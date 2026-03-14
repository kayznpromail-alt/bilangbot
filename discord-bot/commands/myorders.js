'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getOrdersByUser } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('myorders')
    .setDescription('Affiche la liste de tes orders Billgang vérifiés sur ce serveur.'),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const userId = interaction.user.id;
    const guildId = interaction.guildId;

    const orders = getOrdersByUser(userId, guildId);

    if (!orders.length) {
      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle('📋 Mes orders vérifiés')
            .setDescription(
              "Tu n'as encore vérifié aucun order Billgang sur ce serveur.\nUtilise `/verify <order_id>` pour commencer."
            ),
        ],
      });
    }

    // Build the order list — cap at 25 to respect Discord embed field limits
    const displayed = orders.slice(0, 25);
    const lines = displayed.map((row, i) => {
      const date = new Date(row.verified_at).toLocaleString('fr-FR');
      return `**${i + 1}.** \`${row.order_id}\` — ${date}`;
    });

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('📋 Mes orders vérifiés')
      .setDescription(lines.join('\n'))
      .setFooter({
        text:
          orders.length > 25
            ? `Affichage des 25 premiers sur ${orders.length} orders.`
            : `${orders.length} order(s) au total.`,
      })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
