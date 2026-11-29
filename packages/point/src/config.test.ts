import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getSitePointConfig, setSitePointConfig } from './config';

// Mock helpers
function makePrisma(overrides = {}) {
  return {
    sitePointConfig: {
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn().mockResolvedValue({
        id: 1,
        signupBonus: 100,
        clampToZero: true,
        allowNegativeBalance: false,
        defaultLevel: 1,
      }),
    },
    ...overrides,
  };
}

describe('Point config functions', () => {
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(() => {
    prisma = makePrisma();
  });

  describe('getSitePointConfig', () => {
    it('should return defaults when no config row exists', async () => {
      // Given: findUnique returns null (no config stored)
      prisma.sitePointConfig.findUnique = vi.fn().mockResolvedValue(null);

      // When: getSitePointConfig
      const result = await getSitePointConfig(prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient);

      // Then: returns default config
      expect(prisma.sitePointConfig.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
        })
      );
      expect(result).toMatchObject({
        signupBonus: 0,
        clampToZero: true,
        allowNegativeBalance: false,
        defaultLevel: 1,
      });
    });

    it('should return stored config values when row exists', async () => {
      // Given: findUnique returns stored config
      prisma.sitePointConfig.findUnique = vi.fn().mockResolvedValue({
        id: 1,
        signupBonus: 100,
        clampToZero: false,
        allowNegativeBalance: true,
        defaultLevel: 5,
      });

      // When: getSitePointConfig
      const result = await getSitePointConfig(prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient);

      // Then: returns parsed config
      expect(result).toMatchObject({
        signupBonus: 100,
        clampToZero: false,
        allowNegativeBalance: true,
        defaultLevel: 5,
      });
    });
  });

  describe('setSitePointConfig', () => {
    it('should upsert config with merged values', async () => {
      // Given: partial config update
      const partial = {
        signupBonus: 500,
        allowNegativeBalance: true,
      };

      // When: setSitePointConfig
      const result = await setSitePointConfig(
        prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient,
        partial
      );

      // Then: upsert called with merged config (existing values + partial)
      expect(prisma.sitePointConfig.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          create: expect.objectContaining({
            signupBonus: 500,
            clampToZero: true, // default
            allowNegativeBalance: true,
            defaultLevel: 1, // default
          }),
          update: expect.objectContaining({
            signupBonus: 500,
            allowNegativeBalance: true,
          }),
        })
      );
      expect(result).toMatchObject({
        signupBonus: 500,
        clampToZero: true,
        allowNegativeBalance: true,
        defaultLevel: 1,
      });
    });

    it('should upsert with all values when full config provided', async () => {
      // Given: full config update
      const full = {
        signupBonus: 200,
        clampToZero: false,
        allowNegativeBalance: false,
        defaultLevel: 3,
      };

      // When: setSitePointConfig
      const result = await setSitePointConfig(
        prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient,
        full
      );

      // Then: upsert called with all values
      expect(prisma.sitePointConfig.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining(full),
          update: expect.objectContaining(full),
        })
      );
      expect(result).toMatchObject(full);
    });
  });

  // SPEC-LEGACY-PARITY-002 M1 (REQ-MEMB-011·012·014·015, design.md D1)
  describe('확장 설정 (LGP-002 M1)', () => {
    it('행이 없으면 새 키 기본값: 행위 금액 16종 0, 일수 제한 11종 0, 토글 꺼짐, 레벨 기준점 빈 배열', async () => {
      const result = await getSitePointConfig(prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient);
      expect(Object.keys(result.actionAmounts)).toHaveLength(16);
      expect(Object.values(result.actionAmounts).every((v) => v === 0)).toBe(true);
      expect(Object.keys(result.actionDayLimits)).toHaveLength(11);
      expect(Object.values(result.actionDayLimits).every((v) => v === 0)).toBe(true);
      expect(result.levelSteps).toEqual([]);
      expect(result.maxLevel).toBe(30);
      expect(result.disableDownload).toBe(false);
      expect(result.revertDocumentOnDelete).toBe(false);
    });

    it('저장된 행의 새 열을 그대로 돌려준다(일부 키만 저장돼도 나머지는 0)', async () => {
      prisma.sitePointConfig.findUnique = vi.fn().mockResolvedValue({
        id: 1, signupBonus: 0, clampToZero: true, allowNegativeBalance: false, defaultLevel: 1,
        pointName: '코인', maxLevel: 3, levelSteps: [0, 100, 500], levelIconSet: 'gold',
        actionAmounts: { insert_document: 10, download_file: -1, unknown_key: 9 },
        actionDayLimits: { read_document: 7 },
        readExceptNotice: true, readAuthorExceptNotice: false,
        revertDocumentOnDelete: true, revertCommentOnDelete: false, revertUploadOnDelete: true,
        disableDownload: true, disableReadDocument: false,
      });
      const result = await getSitePointConfig(prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient);
      expect(result).toMatchObject({
        pointName: '코인', maxLevel: 3, levelSteps: [0, 100, 500], levelIconSet: 'gold',
        readExceptNotice: true, revertDocumentOnDelete: true, revertUploadOnDelete: true, disableDownload: true,
      });
      expect(result.actionAmounts.insert_document).toBe(10);
      expect(result.actionAmounts.download_file).toBe(-1);
      expect(result.actionAmounts.voter).toBe(0);
      expect(result.actionAmounts).not.toHaveProperty('unknown_key');
      expect(result.actionDayLimits.read_document).toBe(7);
    });

    it('일수 제한은 음수를 거부한다', async () => {
      await expect(
        setSitePointConfig(prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient, {
          actionDayLimits: { read_document: -1 } as never,
        }),
      ).rejects.toThrow();
    });

    it('저장 시 새 키가 upsert 로 전달된다', async () => {
      await setSitePointConfig(prisma as unknown as import('@packages/db/src/prisma.js').PrismaClient, {
        pointName: '코인', levelSteps: [0, 100],
      });
      expect(prisma.sitePointConfig.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ pointName: '코인', levelSteps: [0, 100] }),
        }),
      );
    });
  });
});
