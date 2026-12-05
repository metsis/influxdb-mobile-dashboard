// Prints what's in the bucket so you can fill in .env correctly: npm run inspect
import { InfluxDB, flux } from '@influxdata/influxdb-client';
import { loadDotEnv } from '../env.js';

loadDotEnv();
const { INFLUX_URL, INFLUX_TOKEN, INFLUX_ORG, INFLUX_BUCKET } = process.env;
if (!INFLUX_URL || !INFLUX_TOKEN || !INFLUX_ORG || !INFLUX_BUCKET) {
  console.error('Set INFLUX_URL, INFLUX_TOKEN, INFLUX_ORG and INFLUX_BUCKET in .env first.');
  process.exit(1);
}
const q = new InfluxDB({ url: INFLUX_URL, token: INFLUX_TOKEN }).getQueryApi(INFLUX_ORG);
const values = async (query: ReturnType<typeof flux>) => (await q.collectRows<{ _value: string }>(query)).map((r) => r._value);

console.log(`Bucket "${INFLUX_BUCKET}" (last 30 days)\n`);
const measurements = await values(flux`import "influxdata/influxdb/schema"
schema.measurements(bucket: ${INFLUX_BUCKET}, start: -30d)`);

for (const m of measurements) {
  console.log(`measurement: ${m}`);
  const fields = await values(flux`import "influxdata/influxdb/schema"
schema.measurementFieldKeys(bucket: ${INFLUX_BUCKET}, measurement: ${m}, start: -30d)`);
  console.log(`  fields: ${fields.join(', ')}`);
  const tags = (
    await values(flux`import "influxdata/influxdb/schema"
schema.measurementTagKeys(bucket: ${INFLUX_BUCKET}, measurement: ${m}, start: -30d)`)
  ).filter((t) => !t.startsWith('_'));
  for (const t of tags) {
    const vals = await values(flux`import "influxdata/influxdb/schema"
schema.measurementTagValues(bucket: ${INFLUX_BUCKET}, measurement: ${m}, tag: ${t}, start: -30d)`);
    console.log(`  tag ${t}: ${vals.join(', ')}`);
  }
  console.log();
}
console.log('Set INFLUX_MEASUREMENT, SENSOR_TAG and FIELDS in .env from the output above.');
