import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { data as embedData } from './commands/embed.js';

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log('📡 Enregistrement des slash commands...');
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: [embedData.toJSON()] },
    );
    console.log('✅ Commandes enregistrées avec succès.');
  } catch (err) {
    console.error(err);
  }
})();
