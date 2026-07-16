const { readDb, writeDb } = require('./src/services/dbService');
const { startScheduler } = require('./src/services/schedulerService');

// Reset the automation status back to pending so the scheduler tries again
const data = readDb();
if (data.automations && data.automations.length > 0) {
    data.automations[0].status = 'pending';
    // set scheduled time to 5 seconds ago
    data.automations[0].scheduledTime = new Date(Date.now() - 5000).toISOString();
    writeDb(data);
    console.log("Reset automation to pending.");
}

console.log("Starting scheduler manually to observe behavior...");
// startScheduler(); // Disabled: scheduler runs are commented out for now

// Keep process open for 15 seconds to observe output
setTimeout(() => {
    console.log("Check final status in db.json:");
    const finalData = readDb();
    console.log(JSON.stringify(finalData.automations, null, 2));
    process.exit(0);
}, 15000);
