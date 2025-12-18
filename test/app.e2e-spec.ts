import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { GraphResponse } from '../src/graph/graph.types';
import { AppModule } from './../src/app.module';

type FiltersResponse = {
  filters: Array<{ key: string; description: string }>;
};

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    expect(res.body).toHaveProperty('service');
    expect(res.body).toHaveProperty('endpoints.graph');
  });

  it('/graph/filters (GET)', async () => {
    const res = await request(app.getHttpServer())
      .get('/graph/filters')
      .expect(200);
    const body = res.body as unknown as FiltersResponse;
    expect(body).toHaveProperty('filters');
    expect(Array.isArray(body.filters)).toBe(true);

    const keys = body.filters.map((f) => f.key);
    expect(keys).toEqual(
      expect.arrayContaining(['public-start', 'sink-end', 'has-vulnerability']),
    );
  });

  it('/graph?filters=public-start,sink-end (GET)', async () => {
    const res = await request(app.getHttpServer())
      .get('/graph?filters=public-start,sink-end')
      .expect(200);
    const body = res.body as unknown as GraphResponse;

    expect(body).toHaveProperty('nodes');
    expect(body).toHaveProperty('edges');
    expect(body).toHaveProperty('appliedFilters');
    expect(body.appliedFilters).toEqual(['public-start', 'sink-end']);

    // Sanity: all nodes/edges should be render-friendly
    expect(Array.isArray(body.nodes)).toBe(true);
    expect(Array.isArray(body.edges)).toBe(true);
  });
});
