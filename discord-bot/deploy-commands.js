'use strict';

/**
 * Standalone script to (re-)deploy slash commands to Discord.
 * Run with: node deploy-commands.js
 *
 * Use this when you add/modify commands and want to force an update,
 * or when you want to switch between guild-scoped and global commands.
 */

require('dotenv').config();

const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID) {
  console.error('❌  DISCORD_TOKEN and CLIENT_ID must be set in your .env file.');
  process.exit(1);
}

// ── Load command definitions ──────────────────────────────────────────────────
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs
  .readdirSync(commandsPath)
  .filter((file) => file.endsWith('.js'));

const commands = commandFiles.map((file) => {
  const command = require(path.join(commandsPath, file));
  if (!command.data) {
    throw new Error(`Command file "${file}" is missing a "data" export.`);
  }
  return command.data.toJSON();
});

// ── Deploy ────────────────────────────────────────────────────────────────────
const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

(async () => {
  try {
    console.log(`🔄  Deploying ${commands.length} slash command(s)…`);

    let data;

    if (GUILD_ID) {
      // Guild-scoped — updates are instant
      data = await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
        body: commands,
      });
      console.log(`✅  Successfully registered ${data.length} guild command(s) in guild ${GUILD_ID}.`);
    } else {
      // Global — can take up to 1 hour to propagate
      data = await rest.put(Routes.applicationCommands(CLIENT_ID), {
        body: commands,
      });
      console.log(`✅  Successfully registered ${data.length} global command(s). (May take up to 1h to propagate.)`);
    }
  } catch (error) {
    console.error('❌  Failed to deploy commands:', error);
    process.exit(1);
  }
})();
