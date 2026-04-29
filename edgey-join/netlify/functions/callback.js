export async function handler(event) {
  const code = event.queryStringParameters?.code;

  if (!code) {
    return { statusCode: 302, headers: { Location: '/?error=1' } };
  }

  const {
    DISCORD_CLIENT_ID,
    DISCORD_CLIENT_SECRET,
    DISCORD_BOT_TOKEN,
    GUILD_ID,
    REDIRECT_URI,
  } = process.env;

  try {
    // 1. Exchange code for access token
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
      }),
    });

    if (!tokenRes.ok) throw new Error(`Token exchange failed: ${tokenRes.status}`);
    const { access_token } = await tokenRes.json();

    // 2. Get user info
    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    if (!userRes.ok) throw new Error(`User fetch failed: ${userRes.status}`);
    const user = await userRes.json();

    // 3. Add user to guild
    await fetch(`https://discord.com/api/guilds/${GUILD_ID}/members/${user.id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ access_token }),
    });

    // 4. Create DM channel
    const dmRes = await fetch('https://discord.com/api/users/@me/channels', {
      method: 'POST',
      headers: {
        Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recipient_id: user.id }),
    });

    if (dmRes.ok) {
      const dm = await dmRes.json();

      // 5. Send welcome DM
      await fetch(`https://discord.com/api/channels/${dm.id}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: [
            '**BIENVENUE CHEZ EDGEY !** 👋',
            "Tu as rejoint le serveur officiel **Edgey**.",
            'Découvre nos produits et services dans les channels dédiés.',
            "Si quelqu'un te DM en se faisant passer pour Edgey, c'est une arnaque. Ouvre un ticket.",
          ].join('\n'),
        }),
      });
    }

    return { statusCode: 302, headers: { Location: '/success' } };
  } catch (err) {
    console.error(err);
    return { statusCode: 302, headers: { Location: '/?error=1' } };
  }
}
