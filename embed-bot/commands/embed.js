import {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
} from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('embed')
  .setDescription('Crée et envoie un embed personnalisé');

export async function execute(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('embedModal')
    .setTitle('Créer un embed');

  const titleInput = new TextInputBuilder()
    .setCustomId('embedTitle')
    .setLabel('Titre')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(256);

  const descInput = new TextInputBuilder()
    .setCustomId('embedDescription')
    .setLabel('Description')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(4000);

  const colorInput = new TextInputBuilder()
    .setCustomId('embedColor')
    .setLabel('Couleur (hex, ex: #FF5733)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder('#5865F2');

  const imageInput = new TextInputBuilder()
    .setCustomId('embedImage')
    .setLabel("URL de l'image")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder('https://...');

  const buttonInput = new TextInputBuilder()
    .setCustomId('embedButton')
    .setLabel('Bouton (texte|url) — laisser vide si aucun')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder('Clique ici|https://example.com');

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(descInput),
    new ActionRowBuilder().addComponents(colorInput),
    new ActionRowBuilder().addComponents(imageInput),
    new ActionRowBuilder().addComponents(buttonInput),
  );

  await interaction.showModal(modal);
}

export async function handleModal(interaction) {
  const title = interaction.fields.getTextInputValue('embedTitle');
  const description = interaction.fields.getTextInputValue('embedDescription');
  const colorRaw = interaction.fields.getTextInputValue('embedColor').trim();
  const imageUrl = interaction.fields.getTextInputValue('embedImage').trim();
  const buttonRaw = interaction.fields.getTextInputValue('embedButton').trim();

  const hexRegex = /^#([0-9A-Fa-f]{6})$/;
  const color = hexRegex.test(colorRaw) ? colorRaw : '#5865F2';

  const embed = new EmbedBuilder()
    .setTitle(title)
    .setDescription(description)
    .setColor(color);

  if (imageUrl) embed.setImage(imageUrl);

  const components = [];

  if (buttonRaw) {
    const parts = buttonRaw.split('|');
    if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
      const button = new ButtonBuilder()
        .setLabel(parts[0].trim())
        .setURL(parts[1].trim())
        .setStyle(ButtonStyle.Link);
      components.push(new ActionRowBuilder().addComponents(button));
    }
  }

  await interaction.channel.send({ embeds: [embed], components });
  await interaction.reply({ content: 'Embed envoyé !', ephemeral: true });
}
