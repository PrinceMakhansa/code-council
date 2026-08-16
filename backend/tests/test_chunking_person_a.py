from core.chunking import chunk_file


def test_python_nested_symbols_are_chunked():
    source = '''
class Processor:
    def run(self, data):
        def normalize(x):
            return x.strip()
        return normalize(data)

def outer(value):
    def inner(v):
        return v + 1
    return inner(value)
'''.strip()

    chunks = chunk_file("sample.py", source)
    symbols = {c["symbol"] for c in chunks}

    assert "Processor" in symbols
    assert "run" in symbols
    assert "normalize" in symbols
    assert "outer" in symbols
    assert "inner" in symbols


def test_python_chunk_includes_resolved_imports():
    source = '''
import numpy as np
from utils.cleaners import sanitize as clean

def process(items):
    arr = np.array(items)
    return clean(arr)
'''.strip()

    chunks = chunk_file("resolver.py", source)
    process_chunk = next(c for c in chunks if c["symbol"] == "process")

    assert process_chunk["imports"] == "numpy, utils.cleaners.sanitize"
    assert process_chunk["text"].startswith("Resolved imports: numpy, utils.cleaners.sanitize")


def test_javascript_chunking_extracts_symbols():
    source = '''
function sum(a, b) {
  return a + b;
}

class Counter {
  increment(x) {
    return x + 1;
  }
}
'''.strip()

    chunks = chunk_file("sample.js", source)
    symbols = {c["symbol"] for c in chunks}

    assert "sum" in symbols
    assert "Counter" in symbols
    assert "increment" in symbols