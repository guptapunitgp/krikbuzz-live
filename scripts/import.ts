import { connect } from "../server/infra/db";
import { ingest } from "../server/cricket/archive";

await connect();
console.log("Imported", await ingest(process.argv[2]));
process.exit();
