const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.send('WhatsApp Bot is running!');
});

const server = app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

const authFolder = path.join(__dirname, 'auth_info_baileys');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState(authFolder);

    const sock = makeWASocket({
        printQRInTerminal: false,
        auth: state,
        browser: ['MyBot', 'Chrome', '120.0.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('Scan this QR code with your WhatsApp:');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Disconnected, reconnecting:', shouldReconnect);
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('✅ Bot connected successfully!');
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const sender = msg.key.remoteJid;
        const messageContent = msg.message.conversation || msg.message.extendedTextMessage?.text || '';

        if (!messageContent.startsWith('!')) return;

        const command = messageContent.slice(1).toLowerCase().trim();
        console.log(`Command: ${command} from ${sender}`);

        try {
            if (command === 'ping') {
                await sock.sendMessage(sender, { text: '🏓 Pong! Bot is alive!' });
            }

            else if (command === 'help') {
                const helpText = `🤖 *Available Commands:*
!ping - Check if bot is online
!help - Show this help
!info - Show bot info
!menu - Show feature menu`;
                await sock.sendMessage(sender, { text: helpText });
            }

            else if (command === 'info') {
                await sock.sendMessage(sender, { text: `🤖 Version: 1.0.0\n💻 Status: Online\n🛠️ More features coming...` });
            }

            else if (command === 'menu') {
                const menuText = `📋 *Feature Menu*

🎯 *Basic Commands*
!ping - Check bot response
!info - View bot info

🛡️ *Group Management*
!antilink - Toggle anti-link protection

More fun commands coming soon!`;
                await sock.sendMessage(sender, { text: menuText });
            }

            else if (command === 'antilink') {
                await sock.sendMessage(sender, { text: `🔗 Anti-link triggered! (Demo feature)` });
            }

            else {
                await sock.sendMessage(sender, { text: `Unknown command: !${command}\nType !help for available commands.` });
            }

        } catch (error) {
            console.error('Error:', error);
            await sock.sendMessage(sender, { text: '❌ An error occurred. Please try again.' });
        }
    });
}

console.log('🚀 Starting WhatsApp bot...');
startBot().catch(err => console.error('Startup error:', err));
