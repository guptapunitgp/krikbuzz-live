import { connect } from "../server/db";
import { ingest } from "../server/archive";
process.loadEnvFile();
await connect();
console.log("Imported", await ingest(process.argv[2]));
process.exit();
