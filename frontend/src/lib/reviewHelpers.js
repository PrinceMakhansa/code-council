import { ShieldCheck, Lightning, Cube } from '@phosphor-icons/react';

export const ROLE_META = {
  Security: {
    Icon: ShieldCheck,
    desc: 'Audits vulnerabilities, injection, path traversal, and unsafe executions.',
  },
  Performance: {
    Icon: Lightning,
    desc: 'Evaluates computational complexity, hot loops, and memory usage.',
  },
  Architecture: {
    Icon: Cube,
    desc: 'Assesses coupling, modularity, boundary contracts, and clean design.',
  },
};

export const FALLBACK_ICON = Cube;

export function roleTone(role = '') {
  const r = role.toLowerCase();
  if (r.includes('security')) return 'security';
  if (r.includes('performance')) return 'performance';
  if (r.includes('architecture')) return 'architecture';
  return '';
}

function toConfidence(val) {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return undefined;
}

export function normalizeAgent(agent) {
  const rootConf = toConfidence(agent?.confidence);

  if (agent.round1 || agent.round2) {
    const round1 = agent.round1 ? { ...agent.round1 } : {};
    const round2 = agent.round2 ? { ...agent.round2 } : (agent.round1 ? { ...agent.round1 } : {});

    const r1Conf = toConfidence(round1.confidence) ?? rootConf;
    const r2Conf = toConfidence(round2.confidence) ?? rootConf;

    if (r1Conf !== undefined) round1.confidence = r1Conf;
    if (r2Conf !== undefined) round2.confidence = r2Conf;

    return {
      role: agent.role,
      round1,
      round2,
    };
  }

  const baseRound = {
    status: agent.status,
    risk_level: agent.risk_level || 'unknown',
    opinion: agent.opinion,
    ...(rootConf !== undefined ? { confidence: rootConf } : {}),
  };

  return {
    role: agent.role,
    round1: { ...baseRound },
    round2: { ...baseRound },
  };
}

export function statusClass(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('approv') || s === 'ok' || s === 'safe') return 'approved';
  if (s.includes('flag') || s === 'blocked' || s === 'failed') return 'flagged';
  if (s.includes('concern') || s.includes('warn') || s.includes('needs')) return 'concerned';
  return '';
}
