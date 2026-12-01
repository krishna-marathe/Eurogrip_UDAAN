# Backup and Recovery Procedure

## Backup Command
```bash
docker exec udaan-postgres pg_dump -U udaan -d udaan_dev -Fc -f /tmp/udaan_backup.dump
```

## Non-Destructive Restore Verification
Verified on `2026-12-01`:
1. Created temporary database `udaan_backup_verify`.
2. Restored `/tmp/udaan_dev_verify.dump` via `pg_restore -U udaan -d udaan_backup_verify`.
3. Verified exact row counts matched source (`workshops=4`, `users=10`, `modules=8`).
4. Dropped temporary database `udaan_backup_verify` and removed the temporary dump file.

## Rollback Note
Application container rollback does **not** automatically reverse Prisma schema migrations. Always take a `pg_dump` backup before running `prisma migrate deploy` on any persistent environment.
