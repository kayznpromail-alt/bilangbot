'use strict';

require('dotenv').config();

const { Client, Collection, GatewayIntentBits, REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

// ── Validate required env vars ────────────────────────────────────────────────
const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN) {
  console.error('❌  DISCORD_TOKEN is not set. Check your .env file.');
  process.exit(1);
}
if (!CLIENT_ID) {
  console.error('❌  CLIENT_ID is not set. Check your .env file.');
  process.exit(1);
}

// ── Create Discord client ─────────────────────────────────────────────────────
const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// ── Load commands ─────────────────────────────────────────────────────────────
client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs
  .readdirSync(commandsPath)
  .filter((file) => file.endsWith('.js'));

for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if (!command.data || !command.execute) {
    console.warn(`⚠️  Command file "${file}" is missing "data" or "execute". Skipping.`);
    continue;
  }
  client.commands.set(command.data.name, command);
}

// ── Register slash commands on startup ───────────────────────────────────────
async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);
  const commandPayloads = [...client.commands.values()].map((cmd) =>
    cmd.data.toJSON()
  );

  try {
    console.log(`🔄  Registering ${commandPayloads.length} slash command(s)…`);

    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
        body: commandPayloads,
      });
      console.log(`✅  Guild commands registered instantly for guild ${GUILD_ID}.`);
    } else {
      await rest.put(Routes.applicationCommands(CLIENT_ID), {
        body: commandPayloads,
      });
      console.log('✅  Global commands registered. (May take up to 1h to propagate.)');
    }
  } catch (err) {
    console.error('❌  Failed to register slash commands:', err);
  }
}

// ── Ready event ───────────────────────────────────────────────────────────────
client.once('ready', async (c) => {
  console.log(`🤖  Logged in as ${c.user.tag}`);
  await registerCommands();
});

// ── Interaction handler ───────────────────────────────────────────────────────
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);

  if (!command) {
    console.warn(`⚠️  Unknown command received: ${interaction.commandName}`);
    return;
  }

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`❌  Error executing /${interaction.commandName}:`, error);

    const errorPayload = {
      embeds: [
        {
          color: 0xff0000,
          title: '❌ Une erreur est survenue',
          description:
            'Une erreur inattendue s\'est produite lors du traitement de ta commande. Réessaie dans quelques instants.',
        },
      ],
      ephemeral: true,
    };

    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(errorPayload);
      } else {
        await interaction.reply(errorPayload);
      }
    } catch (replyErr) {
      console.error('❌  Failed to send error reply:', replyErr);
    }
  }
});

// ── Login ─────────────────────────────────────────────────────────────────────
client.login(DISCORD_TOKEN).catch((err) => {
  console.error('❌  Failed to log in to Discord:', err);
  process.exit(1);
});
