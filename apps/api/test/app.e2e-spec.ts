import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Phase 1 Foundation API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns DB connected', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('connected');
  });

  it('denies unauthenticated access to /api/v1/users/me and /api/v1/workshops', async () => {
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/workshops').expect(401);
  });

  it('logs in seeded mechanic and restricts workshops to own workshop only', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/login')
      .send({ username: 'mech_pune_ns', password: 'UdaanDemo!2026' })
      .expect(200);

    const wsRes = await agent.get('/api/v1/workshops').expect(200);
    expect(wsRes.body.data).toHaveLength(1);
    expect(wsRes.body.data[0].influenceId).toBe('UDN-MH-PNQ-0001');
  });

  it('restricts Karnataka regional admin from Maharashtra workshops', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/login')
      .send({ username: 'admin_ka', password: 'UdaanDemo!2026' })
      .expect(200);

    const wsRes = await agent.get('/api/v1/workshops').expect(200);
    expect(wsRes.body.data).toHaveLength(1);
    expect(wsRes.body.data[0].region.code).toBe('KA');
  });
});
