const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { sendSMS, makeCall } = require("./src/services/notificationService");
const { readDb, writeDb } = require("./src/services/dbService");
const { startScheduler, updateStats } = require("./src/services/schedulerService");
const { client: twilioClient } = require("./src/config/twilio");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3020;

app.use(cors());
app.use(express.json());

// API: Get statistics
app.get("/api/stats", (req, res) => {
    const data = readDb();
    res.status(200).json(data.stats);
});

// API: Get contacts list
app.get("/api/contacts", (req, res) => {
    const data = readDb();
    res.status(200).json(data.contacts);
});

// API: Add a new contact
app.post("/api/contacts", (req, res) => {
    const { name, phone, tags } = req.body;

    if (!name || !phone) {
        return res.status(400).json({ success: false, error: "Missing 'name' or 'phone'" });
    }

    const data = readDb();
    
    // Check if contact already exists
    const exists = data.contacts.some(c => c.phone === phone);
    if (exists) {
        return res.status(400).json({ success: false, error: "A contact with this phone number already exists" });
    }

    const newContact = {
        id: 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        name,
        phone,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : []
    };

    data.contacts.push(newContact);
    updateStats(data);
    writeDb(data);

    res.status(201).json({ success: true, contact: newContact });
});

// API: Get scheduled/executed automations
app.get("/api/automations", (req, res) => {
    const data = readDb();
    res.status(200).json(data.automations);
});

// API: Schedule a new automation
app.post("/api/automations", (req, res) => {
    const { name, type, message, scheduledTime, sendTo } = req.body;

    if (!name || !type || !message || !sendTo) {
        return res.status(400).json({ success: false, error: "Missing required fields" });
    }

    const data = readDb();

    // Check if sendTo destination is valid
    if (sendTo !== 'all') {
        const contactExists = data.contacts.some(c => c.phone === sendTo);
        if (!contactExists && !sendTo.startsWith('+')) {
            return res.status(400).json({ success: false, error: "Invalid recipient selected" });
        }
    }

    // Default to immediate execution if no scheduledTime is provided or if it is in the past
    let targetTime = scheduledTime ? new Date(scheduledTime) : new Date();
    if (isNaN(targetTime.getTime())) {
        targetTime = new Date();
    }

    const newAutomation = {
        id: 'auto_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        name,
        type,
        message,
        scheduledTime: targetTime.toISOString(),
        sendTo,
        status: 'pending',
        createdAt: new Date().toISOString()
    };

    data.automations.push(newAutomation);
    updateStats(data);
    writeDb(data);

        // If the automation is scheduled for now or in the past, execute immediately
        (async () => {
            try {
                const target = new Date(newAutomation.scheduledTime);
                const now = new Date();
                if (target <= now) {
                    const recipients = sendTo === 'all' ? data.contacts.map(c => c.phone) : [sendTo];

                    let successCount = 0;
                    let failCount = 0;
                    let lastError = null;

                    for (const phone of recipients) {
                        try {
                            let result;
                            if (newAutomation.type === 'sms') {
                                result = await sendSMS(phone, newAutomation.message);
                            } else {
                                result = await makeCall(phone, newAutomation.message);
                            }

                            if (result && result.success) {
                                successCount++;
                            } else {
                                failCount++;
                                lastError = result ? result.error : 'Unknown error';
                            }
                        } catch (err) {
                            failCount++;
                            lastError = err.message;
                        }
                    }

                    if (failCount > 0 && successCount === 0) {
                        newAutomation.status = 'failed';
                        newAutomation.error = lastError || 'Failed to dispatch to all recipients';
                    } else if (failCount > 0) {
                        newAutomation.status = 'sent';
                        newAutomation.error = `Sent to ${successCount} but failed for ${failCount}. Last error: ${lastError}`;
                    } else {
                        newAutomation.status = 'sent';
                    }

                    updateStats(data);
                    writeDb(data);
                }
            } catch (err) {
                console.error('[API] Error executing automation immediately:', err);
            }
        })();

        res.status(201).json({ success: true, automation: newAutomation });
});

// API: Direct SMS (integrated with stats & db logs)
app.post("/api/sms", async (req, res) => {
    const { to, message } = req.body;

    if (!to || !message) {
        return res.status(400).json({ success: false, error: "Missing 'to' or 'message'" });
    }

    const data = readDb();
    const newAutomation = {
        id: 'auto_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        name: `Direct SMS to ${to}`,
        type: 'sms',
        message,
        scheduledTime: new Date().toISOString(),
        sendTo: to,
                status: 'pending',
        createdAt: new Date().toISOString()
    };

    data.automations.push(newAutomation);
    updateStats(data);
    writeDb(data);

        // Attempt to send immediately
        try {
            const result = await sendSMS(to, message);
            if (result && result.success) {
                newAutomation.status = 'sent';
            } else {
                newAutomation.status = 'failed';
                newAutomation.error = result ? result.error : 'Unknown error while sending SMS';
            }
        } catch (err) {
            newAutomation.status = 'failed';
            newAutomation.error = err.message;
        }

        updateStats(data);
        writeDb(data);

        res.status(200).json({ success: true, message: "Direct SMS processed", automationId: newAutomation.id, status: newAutomation.status, error: newAutomation.error });
});

// API: Direct CALL (integrated with stats & db logs)
app.post("/api/call", async (req, res) => {
    const { to, message } = req.body;

    if (!to || !message) {
        return res.status(400).json({ success: false, error: "Missing 'to' or 'message'" });
    }

    const data = readDb();
    const newAutomation = {
        id: 'auto_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        name: `Direct Call to ${to}`,
        type: 'call',
        message,
        scheduledTime: new Date().toISOString(),
        sendTo: to,
                status: 'pending',
        createdAt: new Date().toISOString()
    };

    data.automations.push(newAutomation);
    updateStats(data);
    writeDb(data);

        // Attempt to place call immediately
        try {
            const result = await makeCall(to, message);
            if (result && result.success) {
                newAutomation.status = 'sent';
            } else {
                newAutomation.status = 'failed';
                newAutomation.error = result ? result.error : 'Unknown error while making call';
            }
        } catch (err) {
            newAutomation.status = 'failed';
            newAutomation.error = err.message;
        }

        updateStats(data);
        writeDb(data);

        res.status(200).json({ success: true, message: "Direct Call processed", automationId: newAutomation.id, status: newAutomation.status, error: newAutomation.error });
});

// API: Check Twilio provider connection status
app.get("/api/provider-status", (req, res) => {
    if (twilioClient) {
        res.status(200).json({ success: true, status: "connected", provider: "twilio" });
    } else {
        res.status(200).json({ success: false, status: "disconnected", provider: "none" });
    }
});

// Start server and background scheduler
app.listen(PORT, () => {
    console.log(`autoNotify server is running on http://localhost:${PORT}`);
    // Background scheduler disabled — startScheduler() commented out
    // startScheduler();
});

// Trigger reload
