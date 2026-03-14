'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { getStats } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('(Admin) Affiche les statistiques de vérification du serveur.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guildId;
    const { total, today } = getStats(guildId);

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('📊 Statistiques de vérification')
      .addFields(
        { name: 'Orders vérifiés (total)', value: total.toLocaleString('fr-FR'), inline: true },
        { name: "Vérifiés aujourd'hui", value: today.toLocaleString('fr-FR'), inline: true }
      )
      .setFooter({ text: interaction.guild?.name ?? 'Serveur' })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
