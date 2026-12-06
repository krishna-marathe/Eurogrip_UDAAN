import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RateLimitService {
  private opCount = 0;

  constructor(private readonly prisma: PrismaService) {}

  async consume(
    bucket: string,
    identifier: string,
    maxRequests: number,
    windowMs = 60_000,
  ): Promise<void> {
    const key = `${bucket}:${crypto
      .createHash('sha256')
      .update(`${bucket}:${identifier}`)
      .digest('hex')
      .slice(0, 32)}`;
    const now = new Date();
    const cutoff = new Date(now.getTime() - windowMs);
    const expiresAt = new Date(now.getTime() + windowMs * 2);

    const rows = await this.prisma.$queryRawUnsafe<Array<{ count: number }>>(
      `INSERT INTO "RateLimitBucket" ("key", "count", "windowStart", "expiresAt")
       VALUES ($1, 1, $2, $3)
       ON CONFLICT ("key") DO UPDATE SET
         "count" = CASE
           WHEN "RateLimitBucket"."windowStart" <= $4 THEN 1
           ELSE "RateLimitBucket"."count" + 1
         END,
         "windowStart" = CASE
           WHEN "RateLimitBucket"."windowStart" <= $4 THEN $2
           ELSE "RateLimitBucket"."windowStart"
         END,
         "expiresAt" = $3
       RETURNING "count"`,
      key,
      now,
      expiresAt,
      cutoff,
    );

    this.opCount += 1;
    if (this.opCount % 25 === 0) {
      await this.prisma.rateLimitBucket.deleteMany({
        where: { expiresAt: { lt: now } },
      });
    }

    const current = rows[0]?.count ?? 1;
    if (current > maxRequests) {
      throw new HttpException(
        'Too many requests; please wait before retrying.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
