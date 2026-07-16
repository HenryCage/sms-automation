const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../db.json');

const initDb = () => {
    if (!fs.existsSync(dbPath)) {
        const defaultData = {
            contacts: [],
            automations: [],
            stats: {
                contacts: 0,
                queued: 0,
                sent: 0,
                failed: 0
            }
        };
        fs.writeFileSync(dbPath, JSON.stringify(defaultData, null, 2), 'utf-8');
    }
};

const readDb = () => {
    initDb();
    try {
        const data = fs.readFileSync(dbPath, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error("Error reading database:", error);
        return { contacts: [], automations: [], stats: { contacts: 0, queued: 0, sent: 0, failed: 0 } };
    }
};

const writeDb = (data) => {
    try {
        fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
        return true;
    } catch (error) {
        console.error("Error writing database:", error);
        return false;
    }
};

module.exports = {
    readDb,
    writeDb
};
