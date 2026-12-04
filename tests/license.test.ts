import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { productionPackages, thirdPartyLicensesText } from '../scripts/licenses';

/**
 * 오픈소스 라이선스 고지 검사.
 * 함께 배포하는 패키지가 바뀌었는데 THIRD_PARTY_LICENSES.txt를 다시 만들지 않으면 실패한다
 * (npm run build가 파일을 다시 만든다).
 */
const ROOT = join(__dirname, '..');

describe('license', () => {
  it('THIRD_PARTY_LICENSES.txt가 최신이고 모든 배포 패키지의 라이선스 원문을 담는다', () => {
    const file = readFileSync(join(ROOT, 'THIRD_PARTY_LICENSES.txt'), 'utf8').replace(/\r\n/g, '\n');
    const pkgs = productionPackages(ROOT);
    expect(pkgs.length).toBeGreaterThan(5);
    for (const p of pkgs) expect(file).toContain(`${p.name}@${p.version}  (${p.license})`);
    // 원문 없이 이름만 적힌 패키지가 없어야 한다
    expect(file).not.toContain('(No license file in this package');
    if (pkgs.every((p) => existsSync(p.dir))) expect(file).toBe(thirdPartyLicensesText(ROOT));
  });
});
