import { Body, Controller, Get, INestApplication, Post, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsString, MaxLength } from 'class-validator';
import request from 'supertest';
import { StrictBody, StrictQuery, StrictValidationPipe } from '../../../src/core/validation/strict-validation.pipe.js';

class NameDto {
  @IsString()
  @MaxLength(5)
    name!: string;
}

@Controller('strict')
class StrictController {
  @Post('strict.json')
  strict(@StrictBody() dto: NameDto): { isDto: boolean; dto: NameDto } {
    return { isDto: dto instanceof NameDto, dto };
  }

  @Get('query.json')
  query(@StrictQuery() dto: NameDto): { isDto: boolean; dto: NameDto } {
    return { isDto: dto instanceof NameDto, dto };
  }

  @Post('plain.json')
  plain(@Body() dto: NameDto): NameDto {
    return dto;
  }
}

describe('StrictValidationPipe', () => {
  it('rejects unknown fields with a 400', async () => {
    const pipe = new StrictValidationPipe();

    await expect(
      pipe.transform({ name: 'ok', role: 'owner' }, { type: 'custom', metatype: NameDto }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('transforms a valid body into the DTO', async () => {
    const pipe = new StrictValidationPipe();
    const result = await pipe.transform({ name: 'ok' }, { type: 'custom', metatype: NameDto });

    expect(result).toBeInstanceOf(NameDto);
    expect(result).toEqual({ name: 'ok' });
  });
});

describe('@StrictBody()', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [StrictController] }).compile();
    app = moduleRef.createNestApplication();
    // Same global pipe as `main.ts`: it must leave `@StrictBody()` parameters alone.
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 400 for an unknown field', async () => {
    const response = await request(app.getHttpServer())
      .post('/strict/strict.json')
      .send({ name: 'ok', organizationId: 1 });

    expect(response.status).toBe(400);
    expect(response.body.message).toEqual(['property organizationId should not exist']);
  });

  it('answers 400 for an invalid field', async () => {
    const response = await request(app.getHttpServer()).post('/strict/strict.json').send({ name: 'too-long' });

    expect(response.status).toBe(400);
  });

  it('passes a valid body through, transformed into the DTO', async () => {
    const response = await request(app.getHttpServer()).post('/strict/strict.json').send({ name: 'ok' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ isDto: true, dto: { name: 'ok' } });
  });

  it('leaves the global pipe stripping unknown fields on plain @Body()', async () => {
    const response = await request(app.getHttpServer())
      .post('/strict/plain.json')
      .send({ name: 'ok', organizationId: 1 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ name: 'ok' });
  });
});

describe('@StrictQuery()', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [StrictController] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (query: string) => request(app.getHttpServer()).get(`/strict/query.json?${query}`);

  it('passes a valid query through, transformed into the DTO', async () => {
    const response = await get('name=ok');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ isDto: true, dto: { name: 'ok' } });
  });

  it.each(['name=ok&role=1', 'name=a&name=b', 'name[]=a', 'name[x]=a', 'name=too-long'])(
    'answers 400 for %s',
    async (query) => {
      expect((await get(query)).status).toBe(400);
    },
  );
});
