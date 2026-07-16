const { readDb, writeDb } = require("./dbService");
const { sendSMS, makeCall } = require("./notificationService");

let intervalId = null;

const updateStats = (data) => {
  data.stats.contacts = data.contacts.length;
  data.stats.queued = data.automations.filter(
    (a) => a.status === "pending",
  ).length;
  data.stats.sent = data.automations.filter((a) => a.status === "sent").length;
  data.stats.failed = data.automations.filter(
    (a) => a.status === "failed",
  ).length;
};

const getRecipients = (sendTo, contacts) => {
  if (sendTo === "all") {
    return contacts.map((c) => c.phone);
  }
  return [sendTo];
};

const checkAndExecuteScheduledAutomations = async () => {
  const data = readDb();
  const now = new Date();
  let dbChanged = false;

  for (let auto of data.automations) {
    if (auto.status === "pending" && new Date(auto.scheduledTime) <= now) {
      auto.status = "processing";
      writeDb(data); // Immediate save to prevent duplicate executions
      dbChanged = true;

      try {
        const recipients = getRecipients(auto.sendTo, data.contacts);
        console.log(
          `[Scheduler] Processing scheduled automation "${auto.name}" to ${recipients.length} recipient(s)`,
        );

        let successCount = 0;
        let failCount = 0;
        let lastError = null;

        for (const phone of recipients) {
          try {
            let result;
            if (auto.type === "sms") {
              result = await sendSMS(phone, auto.message);
            } else {
              result = await makeCall(phone, auto.message);
            }

            if (result.success) {
              successCount++;
            } else {
              failCount++;
              lastError = result.error;
            }
          } catch (err) {
            failCount++;
            lastError = err.message;
          }
        }

        // Set final status based on execution outcomes
        if (failCount > 0 && successCount === 0) {
          auto.status = "failed";
          auto.error = lastError || "Failed to dispatch to all recipients";
        } else if (failCount > 0) {
          auto.status = "sent";
          auto.error = `Sent to ${successCount} but failed for ${failCount}. Last error: ${lastError}`;
        } else {
          auto.status = "sent";
        }
      } catch (outerError) {
        console.error(
          `[Scheduler] Error executing automation "${auto.name}":`,
          outerError,
        );
        auto.status = "failed";
        auto.error = outerError.message;
      }
    }
  }

  if (dbChanged) {
    updateStats(data);
    writeDb(data);
  }
};

const startScheduler = () => {
  if (intervalId) return;

  console.log(
    "[Scheduler] Starting background scheduler loop (10s interval)...",
  );

  // Recovery: Reset any stuck 'processing' automations back to 'pending' on startup
  const data = readDb();
  let changed = false;
  for (let auto of data.automations) {
    if (auto.status === "processing") {
      console.log(
        `[Scheduler] Recovered stuck automation "${auto.name}" (reset to pending)`,
      );
      auto.status = "pending";
      changed = true;
    }
  }
  if (changed) {
    updateStats(data);
    writeDb(data);
  }

  // Perform initial check on startup
  checkAndExecuteScheduledAutomations();

  // Setup periodic polling
  intervalId = setInterval(async () => {
    await checkAndExecuteScheduledAutomations();
  }, 10000);
};

const stopScheduler = () => {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log("[Scheduler] Background scheduler stopped.");
  }
};

module.exports = {
  startScheduler,
  stopScheduler,
  updateStats,
};
