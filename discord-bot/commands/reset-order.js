'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { getVerifiedOrder, deleteVerifiedOrder } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reset-order')
    .setDescription("(Admin) Supprime un order de la base de données pour permettre une re-vérification.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((option) =>
      option
        .setName('order_id')
        .setDescription("L'identifiant de l'order à réinitialiser")
        .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const orderId = interaction.options.getString('order_id').trim();

    // Look up the existing record before deleting
    const existing = getVerifiedOrder(orderId);

    if (!existing) {
      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xff9900)
            .setTitle('⚠️ Order introuvable')
            .setDescription(
              `L'order \`${orderId}\` n'est pas dans la base de données (il n'a peut-être jamais été vérifié).`
            ),
        ],
      });
    }

    const deleted = deleteVerifiedOrder(orderId);

    if (!deleted) {
      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xff0000)
            .setTitle('❌ Erreur')
            .setDescription("Une erreur inattendue s'est produite lors de la suppression."),
        ],
      });
    }

    const verifiedDate = new Date(existing.verified_at).toLocaleString('fr-FR');

    return interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x00c853)
          .setTitle('🗑️ Order réinitialisé')
          .setDescription(
            `L'order \`${orderId}\` a été supprimé de la base de données.`
          )
          .addFields(
            { name: 'Précédemment réclamé par', value: `${existing.username} (<@${existing.user_id}>)`, inline: true },
            { name: 'Vérifié le', value: verifiedDate, inline: true }
          )
          .setFooter({ text: 'Cet order peut désormais être vérifié à nouveau.' })
          .setTimestamp(),
      ],
    });
  },
};
