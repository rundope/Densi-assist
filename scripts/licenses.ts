import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 오픈소스 라이선스 고지 파일(THIRD_PARTY_LICENSES.txt) 만들기.
 * 앱과 함께 배포되는 패키지(package-lock.json에서 개발용이 아닌 것)의 라이선스 원문을 모은다.
 * MIT·Apache-2.0 등은 배포본에 저작권·라이선스 고지를 넣으라고 요구하는데,
 * 빌드(압축)하면 주석이 지워지므로 따로 파일을 만들어 함께 배포한다.
 * 빌드(vite.config.ts)가 이 함수로 파일을 다시 만들고, tests/license.test.ts가 최신인지 검사한다.
 */

export interface PackageInfo {
  name: string;
  version: string;
  license: string;
  dir: string;
}

interface LockEntry {
  version?: string;
  license?: string;
  dev?: boolean;
  devOptional?: boolean;
}

export function productionPackages(root: string): PackageInfo[] {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as { packages: Record<string, LockEntry> };
  const out: PackageInfo[] = [];
  for (const [path, info] of Object.entries(lock.packages)) {
    if (!path || info.dev || info.devOptional) continue;
    out.push({
      name: path.replace(/^.*node_modules\//, ''),
      version: info.version ?? '?',
      license: info.license ?? 'UNKNOWN',
      dir: join(root, path),
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const LICENSE_FILE = /^(licen[cs]e|copying)(\.(md|txt))?$/i;
const NOTICE_FILE = /^notice(\.(md|txt))?$/i;

function readTrimmed(path: string) {
  return readFileSync(path, 'utf8').replace(/\r\n/g, '\n').trim();
}

/** 라이선스 파일이 없는 패키지는 README의 Licensing 절을 쓴다 (예: lerc) */
function readmeLicenseSection(dir: string): string | null {
  const readme = readdirSync(dir).find((f) => /^readme\.md$/i.test(f));
  if (!readme) return null;
  const m = readTrimmed(join(dir, readme)).match(/^#+\s*licen[cs]\w*[^\n]*\n([\s\S]*?)(?=\n#+\s|(?![\s\S]))/im);
  return m ? m[1].replace(/&copy;/g, '(c)').trim() : null;
}

export function thirdPartyLicensesText(root: string): string {
  const pkgs = productionPackages(root);
  const width = Math.max(...pkgs.map((p) => `${p.name}@${p.version}`.length));
  const lines: string[] = [
    'Densi-assist - third-party software notices',
    '============================================',
    '',
    'Densi-assist itself: Copyright (c) 2026 Spoonbills. All rights reserved. See LICENSE.',
    '',
    'Densi-assist includes the open-source packages listed below. Each package is',
    'distributed under its own license, reproduced in full in this file.',
    'This file is generated from package-lock.json by scripts/licenses.ts (npm run build).',
    '',
    'Packages:',
    ...pkgs.map((p) => `  ${`${p.name}@${p.version}`.padEnd(width)}  ${p.license}`),
    '',
    'Acknowledgements (methods, not packages):',
    '  - 2D background removal (rolling ball / sliding paraboloid) is ported from the',
    '    ImageJ 1.x BackgroundSubtracter plugin. ImageJ 1.x is in the public domain.',
    '  - Baseline algorithms (AsLS, airPLS, arPLS, psalsa, SNIP, ModPoly, IModPoly) are',
    '    implemented from their published papers, with the pybaselines library',
    '    (BSD-3-Clause) used as a reference.',
  ];
  for (const p of pkgs) {
    lines.push('', '-'.repeat(78), `${p.name}@${p.version}  (${p.license})`, '-'.repeat(78), '');
    if (!existsSync(p.dir)) {
      lines.push(`(Package folder not found when this file was generated. License: ${p.license})`);
      continue;
    }
    const files = readdirSync(p.dir);
    const lic = files.filter((f) => LICENSE_FILE.test(f)).sort();
    if (lic.length) {
      for (const f of lic) lines.push(readTrimmed(join(p.dir, f)));
    } else {
      const section = readmeLicenseSection(p.dir);
      lines.push(section ?? `(No license file in this package. License: ${p.license})`);
      if (/apache/i.test(p.license)) lines.push('', '(The full Apache License 2.0 text appears elsewhere in this file.)');
    }
    for (const f of files.filter((f) => NOTICE_FILE.test(f)).sort()) lines.push('', `NOTICE:`, readTrimmed(join(p.dir, f)));
  }
  return lines.join('\n') + '\n';
}

/** HTML 주석 안에 넣을 수 있게 바꾼다 ("--"가 있으면 주석이 거기서 끝날 수 있음) */
export function asHtmlComment(text: string) {
  return `<!--\n${text.replace(/--/g, '- -')}-->`;
}
