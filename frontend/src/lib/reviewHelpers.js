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

export function normalizeAgent(agent) {
  if (agent.round1 || agent.round2) {
    return {
      role: agent.role,
      round1: agent.round1 || {},
      round2: agent.round2 || agent.round1 || {},
    };
  }

  return {
    role: agent.role,
    round1: {
      status: agent.status,
      risk_level: agent.risk_level || 'unknown',
      opinion: agent.opinion,
    },
    round2: {
      status: agent.status,
      risk_level: agent.risk_level || 'unknown',
      opinion: agent.opinion,
    },
  };
}

export function statusClass(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('approv') || s === 'ok' || s === 'safe') return 'approved';
  if (s.includes('flag') || s === 'blocked' || s === 'failed') return 'flagged';
  if (s.includes('concern') || s.includes('warn') || s.includes('needs')) return 'concerned';
  return '';
}
