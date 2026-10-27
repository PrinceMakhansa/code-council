import os
import ast
import re
import logging
from pathlib import Path

try:
    from tree_sitter_language_pack import get_parser

    _TREE_SITTER_AVAILABLE = True
except (ImportError, OSError):  # native lib missing or blocked by OS policy
    get_parser = None
    _TREE_SITTER_AVAILABLE = False

log = logging.getLogger(__name__)

LANGUAGE_CONFIG = {
    "python": {
        "extensions": [".py"],
        "chunk_node_types": ["function_definition", "class_definition"],
    },
    "javascript": {
        "extensions": [".js", ".jsx", ".mjs"],
        "chunk_node_types": ["function_declaration", "class_declaration", "method_definition"],
    },
    "typescript": {
        "extensions": [".ts", ".tsx"],
        "chunk_node_types": ["function_declaration", "class_declaration", "method_definition"],
    },
    "go": {
        "extensions": [".go"],
        "chunk_node_types": ["function_declaration", "method_declaration", "type_spec"],
    },
    "rust": {
        "extensions": [".rs"],
        "chunk_node_types": ["function_item", "impl_item", "trait_item"],
    },
    "java": {
        "extensions": [".java"],
        "chunk_node_types": ["method_declaration", "class_declaration", "interface_declaration"],
    },
}

IGNORED_DIRS = {
    ".git",
    ".hg",
    ".svn",
    "node_modules",
    ".venv",
    "venv",
    "__pycache__",
    ".mypy_cache",
    ".pytest_cache",
}

DOC_EXTENSIONS = {".md", ".rst"}


def detect_language(file_path: str) -> str | None:
    ext = Path(file_path).suffix
    for lang, config in LANGUAGE_CONFIG.items():
        if ext in config["extensions"]:
            return lang
    return None


def _extract_name(node, source_lines: list[str]) -> str:
    identifier_types = {"identifier", "property_identifier", "type_identifier"}
    for child in node.children:
        if child.type in identifier_types:
            line = source_lines[child.start_point[0]]
            return line[child.start_point[1]:child.end_point[1]]
    return ""


def _python_import_index(source_code: str) -> dict[str, str]:
    """Build alias->module mapping for simple Python import resolution."""
    try:
        tree = ast.parse(source_code)
    except SyntaxError:
        return {}

    index: dict[str, str] = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                key = alias.asname or alias.name.split(".")[0]
                index[key] = alias.name
        elif isinstance(node, ast.ImportFrom) and node.module:
            for alias in node.names:
                if alias.name == "*":
                    continue
                key = alias.asname or alias.name
                index[key] = f"{node.module}.{alias.name}"
    return index


def _resolve_used_imports(chunk_text: str, import_index: dict[str, str]) -> str:
    if not import_index:
        return ""
    identifiers = set(re.findall(r"\b[A-Za-z_][A-Za-z0-9_]*\b", chunk_text))
    used = sorted({import_index[name] for name in identifiers if name in import_index})
    return ", ".join(used)


def _ast_chunk_python(file_path: str, source_code: str) -> list[dict]:
    """AST chunking fallback for Python, used when tree-sitter is unavailable.

    Mirrors ``chunk_file``'s tree-sitter output: one chunk per class/function,
    including nested definitions, with resolved imports.
    """
    try:
        tree = ast.parse(source_code)
    except SyntaxError:
        return fallback_chunk(file_path, source_code)

    source_lines = source_code.splitlines()
    import_index = _python_import_index(source_code)
    chunks = []

    def walk(node):
        for child in ast.iter_child_nodes(node):
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                start_line = child.lineno
                end_line = getattr(child, "end_lineno", None) or start_line
                chunk_text = "\n".join(source_lines[start_line - 1:end_line])
                imports_used = _resolve_used_imports(chunk_text, import_index)
                chunks.append({
                    "text": (
                        f"Resolved imports: {imports_used}\n{chunk_text}"
                        if imports_used
                        else chunk_text
                    ),
                    "file": file_path,
                    "start_line": start_line,
                    "end_line": end_line,
                    "symbol": child.name,
                    "language": "python",
                    "imports": imports_used,
                })
            walk(child)

    walk(tree)
    return chunks


def _fallback_chunk_for(file_path: str, language: str, source_code: str) -> list[dict]:
    """Degrade gracefully when a grammar or the native library is unavailable."""
    if language == "python":
        return _ast_chunk_python(file_path, source_code)
    return fallback_chunk(file_path, source_code)


def chunk_file(file_path: str, source_code: str) -> list[dict]:
    language = detect_language(file_path)
    if language is None:
        return fallback_chunk(file_path, source_code)

    if not _TREE_SITTER_AVAILABLE:
        return _fallback_chunk_for(file_path, language, source_code)

    try:
        parser = get_parser(language)
    except Exception as exc:  # grammar not shipped in the installed pack
        log.warning("tree-sitter grammar unavailable for %s (%s); using fallback chunking", language, exc)
        return _fallback_chunk_for(file_path, language, source_code)

    tree = parser.parse(bytes(source_code, "utf8"))
    chunk_node_types = LANGUAGE_CONFIG[language]["chunk_node_types"]

    chunks = []
    source_lines = source_code.splitlines()
    import_index = _python_import_index(source_code) if language == "python" else {}

    def walk(node):
        if node.type in chunk_node_types:
            start_line = node.start_point[0] + 1
            end_line = node.end_point[0] + 1
            chunk_text = "\n".join(source_lines[start_line - 1:end_line])
            imports_used = _resolve_used_imports(chunk_text, import_index)
            chunks.append({
                "text": (
                    f"Resolved imports: {imports_used}\n{chunk_text}"
                    if imports_used
                    else chunk_text
                ),
                "file": file_path,
                "start_line": start_line,
                "end_line": end_line,
                "symbol": _extract_name(node, source_lines),
                "language": language,
                "imports": imports_used,
            })
        for child in node.children:
            walk(child)

    walk(tree.root_node)
    return chunks


def fallback_chunk(file_path: str, source_code: str, chunk_size: int = 40) -> list[dict]:
    lines = source_code.splitlines()
    chunks = []
    for i in range(0, len(lines), chunk_size):
        block = lines[i:i + chunk_size]
        chunks.append({
            "text": "\n".join(block),
            "file": file_path,
            "start_line": i + 1,
            "end_line": min(i + chunk_size, len(lines)),
            "symbol": "",
            "language": "unknown",
        })
    return chunks


def should_index_file(file_path: str) -> bool:
    ext = Path(file_path).suffix.lower()
    if detect_language(file_path) is not None:
        return True
    return ext in DOC_EXTENSIONS


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def chunk_repo(repo_path: str) -> list[dict]:
    max_file_bytes = _env_int("CODECOUNCIL_MAX_FILE_BYTES", 1_000_000)
    max_repo_bytes = _env_int("CODECOUNCIL_MAX_REPO_BYTES", 50_000_000)
    repo_real = os.path.realpath(repo_path)
    all_chunks = []
    total_bytes = 0
    for root, dirs, files in os.walk(repo_path):
        dirs[:] = [
            d
            for d in dirs
            if d not in IGNORED_DIRS
            and not d.startswith(".")
            and not os.path.islink(os.path.join(root, d))
        ]
        for fname in files:
            if fname.startswith("."):
                continue
            fpath = os.path.join(root, fname)
            if os.path.islink(fpath):
                log.debug("Skipping symlinked file: %s", fpath)
                continue
            real_fpath = os.path.realpath(fpath)
            if real_fpath != repo_real and not real_fpath.startswith(
                repo_real + os.sep
            ):
                log.debug("Skipping file outside repository root: %s", fpath)
                continue
            if not should_index_file(fpath):
                continue
            try:
                size = os.path.getsize(fpath)
            except OSError:
                continue
            if size > max_file_bytes:
                log.debug(
                    "Skipping oversized file %s (%s bytes > %s limit)",
                    fpath,
                    size,
                    max_file_bytes,
                )
                continue
            total_bytes += size
            if total_bytes > max_repo_bytes:
                raise ValueError(
                    f"Repository exceeds CODECOUNCIL_MAX_REPO_BYTES limit "
                    f"({max_repo_bytes} bytes)."
                )
            try:
                with open(fpath, "r", encoding="utf-8") as f:
                    source = f.read()
                all_chunks.extend(chunk_file(fpath, source))
            except (UnicodeDecodeError, PermissionError, OSError):
                continue
    return all_chunks
