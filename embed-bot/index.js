import 'dotenv/config';
import { Client, GatewayIntentBits, Collection } from 'discord.js';
import { data as embedData, execute as embedExecute, handleModal } from './commands/embed.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.commands = new Collection();
client.commands.set(embedData.name, { data: embedData, execute: embedExecute });

client.once('ready', () => {
  console.log(`✅ Edgey bot connecté en tant que ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    try {
      await command.execute(interaction);
    } catch (err) {
      console.error(err);
      const msg = { content: 'Une erreur est survenue.', ephemeral: true };
      interaction.replied || interaction.deferred
        ? await interaction.followUp(msg)
        : await interaction.reply(msg);
    }
  }

  if (interaction.isModalSubmit() && interaction.customId === 'embedModal') {
    try {
      await handleModal(interaction);
    } catch (err) {
      console.error(err);
      const msg = { content: "Erreur lors de l'envoi de l'embed.", ephemeral: true };
      interaction.replied || interaction.deferred
        ? await interaction.followUp(msg)
        : await interaction.reply(msg);
    }
  }
});

client.login(process.env.TOKEN);
