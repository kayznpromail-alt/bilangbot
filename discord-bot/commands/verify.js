'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { getOrder } = require('../utils/billgang');
const {
  getVerifiedOrder,
  saveVerifiedOrder,
  logAttempt,
  countRecentAttempts,
} = require('../utils/database');

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute

module.exports = {
  data: new SlashCommandBuilder()
    .setName('verify')
    .setDescription('Vérifie ton order ID Billgang pour obtenir le rôle acheteur.')
    .addStringOption((option) =>
      option
        .setName('order_id')
        .setDescription("Ton identifiant de commande Billgang (ex: ORD-XXXXXXXX)")
        .setRequired(true)
    ),

  async execute(interaction) {
    // Defer immediately — API call may take a moment
    await interaction.deferReply({ ephemeral: true });

    const orderId = interaction.options.getString('order_id').trim();
    const userId = interaction.user.id;
    const username = interaction.user.tag;
    const guildId = interaction.guildId;

    // ── Rate-limit check ────────────────────────────────────────────────────
    const recentAttempts = countRecentAttempts(userId, RATE_LIMIT_WINDOW_MS);
    if (recentAttempts >= RATE_LIMIT_MAX) {
      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xff0000)
            .setTitle('⏳ Trop de tentatives')
            .setDescription(
              `Tu as atteint la limite de **${RATE_LIMIT_MAX} tentatives par minute**.\nMerci de réessayer dans un instant.`
            ),
        ],
      });
    }

    // ── Already in DB? ───────────────────────────────────────────────────────
    const existing = getVerifiedOrder(orderId);
    if (existing) {
      logAttempt(orderId, userId, guildId, false);

      const isSameUser = existing.user_id === userId;
      const verifiedDate = new Date(existing.verified_at).toLocaleString('fr-FR');

      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xff9900)
            .setTitle('⚠️ Order déjà vérifié')
            .setDescription(
              isSameUser
                ? `Cet order (\`${orderId}\`) a déjà été vérifié **par toi** le ${verifiedDate}.`
                : `Cet order (\`${orderId}\`) a déjà été réclamé par un **autre utilisateur** le ${verifiedDate}.\nSi tu penses qu'il s'agit d'une erreur, contacte un administrateur.`
            ),
        ],
      });
    }

    // ── Call Billgang API ────────────────────────────────────────────────────
    let order;
    try {
      order = await getOrder(orderId);
    } catch (err) {
      logAttempt(orderId, userId, guildId, false);
      console.error('[verify] Billgang API error:', err.message);

      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xff0000)
            .setTitle('❌ Erreur API')
            .setDescription(
              "Une erreur est survenue lors de la communication avec l'API Billgang. Réessaie dans quelques instants."
            ),
        ],
      });
    }

    if (!order) {
      logAttempt(orderId, userId, guildId, false);

      return interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xff0000)
            .setTitle('❌ Order introuvable')
            .setDescription(
              `Aucun order avec l'identifiant \`${orderId}\` n'a été trouvé sur Billgang.\nVérifie que tu as bien copié ton order ID.`
            ),
        ],
      });
    }

    // ── Save to DB ───────────────────────────────────────────────────────────
    saveVerifiedOrder(orderId, userId, username, guildId, order);
    logAttempt(orderId, userId, guildId, true);

    // ── Assign buyer role if configured ─────────────────────────────────────
    const buyerRoleId = process.env.BUYER_ROLE_ID;
    let roleAssigned = false;

    if (buyerRoleId && interaction.guild) {
      try {
        const member = await interaction.guild.members.fetch(userId);
        if (!member.roles.cache.has(buyerRoleId)) {
          await member.roles.add(buyerRoleId);
        }
        roleAssigned = true;
      } catch (err) {
        console.error('[verify] Failed to assign buyer role:', err.message);
      }
    }

    // ── Build success embed ──────────────────────────────────────────────────
    const productName =
      order?.product?.name ||
      order?.items?.[0]?.name ||
      'Produit inconnu';

    const amount =
      order?.total !== undefined
        ? `${order.total} ${order?.currency ?? ''}`.trim()
        : 'Montant inconnu';

    const purchaseDate = order?.created_at
      ? new Date(order.created_at).toLocaleString('fr-FR')
      : 'Date inconnue';

    const embed = new EmbedBuilder()
      .setColor(0x00c853)
      .setTitle('✅ Vérification réussie !')
      .addFields(
        { name: 'Order ID', value: `\`${orderId}\``, inline: true },
        { name: 'Produit', value: productName, inline: true },
        { name: 'Montant', value: amount, inline: true },
        { name: "Date d'achat", value: purchaseDate, inline: true }
      )
      .setFooter({ text: roleAssigned ? '🎉 Le rôle acheteur t\'a été attribué !' : '' })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
