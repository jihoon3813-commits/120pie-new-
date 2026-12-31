import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
const crons = cronJobs();
crons.interval("120pie Instagram instant forms", {minutes:5}, internal.pieMeta.pull, {});
crons.interval("120pie expire import receipts", {hours:12}, internal.pieMeta.clearReceipts, {});
export default crons;
