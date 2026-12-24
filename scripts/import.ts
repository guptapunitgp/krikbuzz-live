import { connect } from "../server/db";
import { ingest } from "../server/archive";

await connect();
console.log("Imported", await ingest(process.argv[2]));
process.exit();
