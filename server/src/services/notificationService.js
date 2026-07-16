const { client } = require('../config/twilio');

const sendSMS = async (to, body) => {
    if (!client) throw new Error("Twilio credentials not configured properly");
    
    try {
        const message = await client.messages.create({
            body,
            from: process.env.TWILIO_FROM_NUMBER,
            to
        });
        return { success: true, messageId: message.sid };
    } catch (error) {
        console.error("Error sending SMS:", error);
        return { success: false, error: error.message };
    }
};

const makeCall = async (to, message) => {
    if (!client) throw new Error("Twilio credentials not configured properly");

    try {
        // TwiML allows us to specify instructions. For a dynamic message, we use twimlets echo
        const twimlUrl = `http://twimlets.com/echo?Twiml=${encodeURIComponent(`<Response><Say>${message}</Say></Response>`)}`;
        
        const call = await client.calls.create({
            url: twimlUrl,
            to,
            from: process.env.TWILIO_FROM_NUMBER
        });
        return { success: true, callId: call.sid };
    } catch (error) {
        console.error("Error making call:", error);
        return { success: false, error: error.message };
    }
};

module.exports = {
    sendSMS,
    makeCall
};
