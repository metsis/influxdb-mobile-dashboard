import { z } from 'zod';

const jsonRecord = <T extends z.ZodTypeAny>(value: T) =>
  z
    .string()
    .default('{}')
    .transform((s, ctx) => {
      try {
        return z.record(value).parse(JSON.parse(s || '{}'));
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'must be a JSON object' });
        return z.NEVER;
      }
    });

const schema = z.object({
  INFLUX_URL: z.string().url(),
  INFLUX_TOKEN: z.string().min(1),
  INFLUX_ORG: z.string().min(1),
  INFLUX_BUCKET: z.string().min(1),
  INFLUX_MEASUREMENT: z.string().min(1).default('sensors'),
  SENSOR_TAG: z.string().min(1).default('location'),
  FIELDS: z
    .string()
    .default('temperature,humidity,pressure')
    .transform((s) => s.split(',').map((f) => f.trim()).filter(Boolean)),
  /** Display names: {"tagValue":"Nice name"} */
  SENSOR_LABELS: jsonRecord(z.string()),
  /** Multipliers applied to raw values, e.g. {"pressure":0.01} to turn Pa into hPa */
  FIELD_SCALE: jsonRecord(z.number()),
  STALE_AFTER_MIN: z.coerce.number().positive().default(15),
  /** How far back to look for a sensor's latest value */
  LATEST_LOOKBACK: z.string().regex(/^\d+[mhdw]$/).default('30d'),
  CACHE_TTL_SEC: z.coerce.number().nonnegative().default(30),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  STATIC_DIR: z.string().optional(),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid configuration:\n${issues}\nSee .env.example`);
  }
  return parsed.data;
}
