/**
 * lemon-squeezy.js — LemonSqueezy Webhook Handler
 * 
 * Vercel Serverless Function for processing LemonSqueezy
 * webhooks (subscription created, updated, cancelled).
 * 
 * Deploy this at: /api/lemon-squeezy
 */

/**
 * Verify LemonSqueezy webhook signature
 * Docs: https://docs.lemonsqueezy.com/help/webhooks#signing-requests
 */
function verifySignature(req) {
    // In production, verify the X-Signature header
    // using your webhook secret from LemonSqueezy dashboard
    const signature = req.headers['x-signature'];
    const webhookSecret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
    
    if (!webhookSecret) return true; // Skip if not configured
    if (!signature) return false;
    
    // TODO: Implement HMAC verification
    // const crypto = require('crypto');
    // const expected = crypto
    //     .createHmac('sha256', webhookSecret)
    //     .update(JSON.stringify(req.body))
    //     .digest('hex');
    // return signature === expected;
    
    return true; // Return true during development
}

module.exports = async (req, res) => {
    // Webhook only accepts POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Verify signature
    if (!verifySignature(req)) {
        return res.status(401).json({ error: 'Invalid signature' });
    }

    try {
        const event = req.body;
        const eventName = event.meta?.event_name;
        const data = event.data;

        console.log('LemonSqueezy webhook received:', eventName);

        switch (eventName) {
            case 'order_created':
                // Handle new order
                console.log('New order:', data.id);
                // TODO: Grant access based on variant_id
                break;

            case 'subscription_created':
                // Handle new subscription
                console.log('New subscription:', data.id);
                // TODO: Activate subscription in your database
                break;

            case 'subscription_updated':
                // Handle subscription update
                console.log('Subscription updated:', data.id);
                break;

            case 'subscription_cancelled':
                // Handle cancellation
                console.log('Subscription cancelled:', data.id);
                // TODO: Deactivate subscription
                break;

            default:
                console.log('Unhandled event:', eventName);
        }

        // Always respond 200 to acknowledge receipt
        return res.status(200).json({ received: true });

    } catch (error) {
        console.error('Webhook error:', error);
        return res.status(500).json({ error: error.message });
    }
};
