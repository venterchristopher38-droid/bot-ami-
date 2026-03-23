const { Client, GatewayIntentBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionsBitField, EmbedBuilder, Partials } = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildMembers,
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

// --- CONFIGURATION ---
const TOKEN = process.env.TOKEN;
const SALON_VERIF_ID = '1483259123314331738'; 
const SALON_LOGS_ID = '1483587114070179931'; 
const CATEGORY_TICKETS = '1483238806738960511';

// RÔLES STAFF CLASSIQUE
const ROLE_VERIFIE = '1483553576122060870'; 
const ROLE_LEAD_ADMIN = '1483243375565209832'; 
const ROLE_TESTEUR = '1483243110971473972'; 
const ROLE_GAME_ADMIN = '1483243194098389153'; 
const ROLE_SENIOR_GAME_ADMIN = '1483243270933844089'; 

// RÔLE RÉFÉRENT ILLÉGAL (Remplace l'ID ci-dessous par le vrai)
const ROLE_REFERENT_ILLEGAL = '1484002007596400670'; 

client.once('ready', () => {
    console.log(`✅ Bot opérationnel : ${client.user.tag}`);
});

// --- LOGS ---
client.on('messageDelete', async (message) => {
    if (!message || !message.author || message.author.bot || !message.guild) return;
    const logChannel = message.guild.channels.cache.get(SALON_LOGS_ID);
    if (!logChannel) return;
    try {
        const embed = new EmbedBuilder()
            .setTitle("🗑️ Message Supprimé")
            .setColor(0xFF0000)
            .addFields(
                { name: "Auteur", value: `<@${message.author.id}>`, inline: true },
                { name: "Salon", value: `<#${message.channel.id}>`, inline: true },
                { name: "Contenu", value: message.content || "*Inconnu*" }
            ).setTimestamp();
        logChannel.send({ embeds: [embed] });
    } catch (e) {}
});

// --- INTERACTIONS ---
client.on('interactionCreate', async (interaction) => {
    
    // COMMANDE /TICKET
    if (interaction.isChatInputCommand() && interaction.commandName === 'ticket') {
        const embed = new EmbedBuilder()
            .setTitle("📩 Support - 22 Side Roleplay")
            .setDescription("Choisissez la catégorie de votre demande.")
            .setColor(0x004831);
        
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_legal').setLabel('⚖️ Légal').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('ticket_illegal').setLabel('🎭 Illégal').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('ticket_ck').setLabel('💀 Demande de CK').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_autre').setLabel('❓ Autre').setStyle(ButtonStyle.Secondary)
        );
        await interaction.reply({ content: "Menu envoyé.", ephemeral: true });
        await interaction.channel.send({ embeds: [embed], components: [row] });
    }

    // GESTION DES BOUTONS
    if (interaction.isButton()) {
        if (interaction.customId === 'close_ticket') return interaction.channel.delete().catch(() => null);

        if (interaction.customId.startsWith('ticket_')) {
            const type = interaction.customId.split('_')[1];
            let ticketEmoji = type === 'ck' ? "💀" : type === 'legal' ? "🟢" : type === 'illegal' ? "🔴" : "⚪";
            let ticketColor = type === 'ck' ? 0x000000 : type === 'legal' ? 0x2ecc71 : type === 'illegal' ? 0xe74c3c : 0xffffff;

            try {
                await interaction.guild.roles.fetch();

                // 1. BASE DES PERMISSIONS (Tout le monde est banni sauf l'utilisateur)
                let overwrites = [
                    { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                    { id: interaction.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory] }
                ];

                // 2. LOGIQUE RESTRICTIVE POUR LE CK
                if (type === 'ck') {
                    // SEUL le référent illégal voit le ticket (Le Lead Admin est exclu ici)
                    overwrites.push({ 
                        id: ROLE_REFERENT_ILLEGAL, 
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory] 
                    });
                } else {
                    // TICKETS NORMAUX : Le Staff et le Lead Admin voient
                    overwrites.push(
                        { id: ROLE_TESTEUR, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
                        { id: ROLE_GAME_ADMIN, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
                        { id: ROLE_SENIOR_GAME_ADMIN, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
                        { id: ROLE_LEAD_ADMIN, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageChannels] }
                    );
                }

                const ch = await interaction.guild.channels.create({
                    name: `${ticketEmoji}-${interaction.user.username}`,
                    type: ChannelType.GuildText,
                    parent: CATEGORY_TICKETS,
                    permissionOverwrites: overwrites,
                });

                await interaction.reply({ content: `✅ Ticket ouvert : ${ch}`, ephemeral: true });

                // PING SÉLECTIF
                const pingRole = type === 'ck' ? ROLE_REFERENT_ILLEGAL : ROLE_TESTEUR; // On choisit un rôle à ping pour la mention simple
                const fullPing = type === 'ck' ? `<@&${ROLE_REFERENT_ILLEGAL}>` : `<@&${ROLE_TESTEUR}> <@&${ROLE_GAME_ADMIN}> <@&${ROLE_SENIOR_GAME_ADMIN}>`;

                await ch.send({ 
                    content: `🔔 **Nouveau Ticket (${type.toUpperCase()})** | ${fullPing}`,
                    allowedMentions: { roles: type === 'ck' ? [ROLE_REFERENT_ILLEGAL] : [ROLE_TESTEUR, ROLE_GAME_ADMIN, ROLE_SENIOR_GAME_ADMIN] } 
                });

                const embedTicket = new EmbedBuilder()
                    .setTitle(`${ticketEmoji} Dossier ${type.toUpperCase()}`)
                    .setColor(ticketColor)
                    .setDescription(`Bonjour <@${interaction.user.id}>,\n\nVotre demande a été transmise au responsable concerné.`)
                    .setTimestamp();

                const btn = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('close_ticket').setLabel('Fermer le ticket').setStyle(ButtonStyle.Danger)
                );

                await ch.send({ embeds: [embedTicket], components: [btn] });
            } catch (error) { console.error(error); }
        }
    }
});

// --- VERIFICATION ---
client.on('messageReactionAdd', async (reaction, user) => {
    if (user.bot || reaction.message.channel.id !== SALON_VERIF_ID) return;
    if (reaction.partial) await reaction.fetch();
    if (reaction.emoji.name === '✅') {
        const member = await reaction.message.guild.members.fetch(user.id);
        const role = reaction.message.guild.roles.cache.get(ROLE_VERIFIE);
        if (role) await member.roles.add(role);
    }
});

client.login(TOKEN);