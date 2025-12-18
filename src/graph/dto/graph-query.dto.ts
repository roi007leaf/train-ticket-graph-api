import { Transform } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class GraphQueryDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;

    if (Array.isArray(value)) {
      return value
        .flatMap((v) => String(v).split(','))
        .map((s) => s.trim())
        .filter(Boolean);
    }

    return String(value)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  })
  filters?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.trunc(n) : undefined;
  })
  limitNodes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : undefined;
  })
  offsetNodes?: number;
}
