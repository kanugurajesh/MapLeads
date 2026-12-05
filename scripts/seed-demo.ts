/**
 * Seeds clearly-labelled DEMO data so you can explore the dashboard without API keys.
 * Usage: npm run demo:seed
 */
import { seedDemo } from "../src/lib/demo";

const id = seedDemo();
console.log(`Seeded demo search #${id} with 48 fictional places, AI scores and a demo lead list.`);
