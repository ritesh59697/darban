# Try Darban: one real payment by an AI agent, on Celo, in about 10 minutes

Darban is a doorkeeper for AI agents that spend money. You give a small agent a **key with limits**: a spending cap, a list of the only things it can touch, and an end date. Before it pays anyone, it checks them at the door: is a verified human behind them, or a registered agent? Then you take the key back.

> **What it costs you (measured on Celo mainnet, prices from CoinGecko on 4 Dec 2026: 1 CELO ≈ US$0.0527 ≈ ₹4.90, 1 USD₮ ≈ ₹92.9)**
>
> | Item | Paid in | Amount | ≈ INR |
> | --- | --- | --- | --- |
> | One-time agent-key registration (Altana KeyStore; priced in US dollars, so the CELO figure moves with the price) | CELO | 18.9 CELO | ₹93 |
> | Relay fee for the grant | USD₮ | 0.033 | ₹3 |
> | The payment itself (your choice; example) | USD₮ | 0.10 | ₹9 |
> | Relay fees for pay, revoke and send-back (about 0.005 each) | USD₮ | 0.015 | ₹1.4 |
> | **Total for one run** | | **18.9 CELO + 0.15 USD₮ ≈ US$1.14** | **≈ ₹106** |
>
> **Recommended budget: 23 CELO + 1 USD₮ ≈ US$2.20 ≈ ₹206.** The relay wants about 21 CELO in the wallet before the grant, even though it uses about 18.9. You can send leftover USD₮ back at the end; leftover CELO (about 4) stays in the Darban wallet. You pay no other gas: Altana's relay submits the transactions and takes its fee in USD₮.

You do everything yourself, from your own phone or laptop, with your own money (about US$2). Nobody else, including the Darban team, can move your funds or cancel your key.

**Link:** `https://<darban-host>/try` (the page) · `https://<darban-host>/guide` (this guide)

---

## 1. Get a wallet to fund from

You need somewhere to buy two Celo tokens and send them out.

- **Recommended in India: the Binance app.** Sign up and complete KYC, then buy **CELO**.
- **Alternative: MiniPay** (inside Opera Mini on Android) or **Valora**. Both are Celo wallets with a built-in swap.

The Darban wallet itself is created on the page in step 3. Its key is a **passkey** on your device, so there is no seed phrase to write down.

## 2. Get the tokens yourself (about US$2.20, ₹206)

| What | How much | Why |
| --- | --- | --- |
| CELO | **23 CELO** (≈ US$1.21, ₹113) | The one-time fee to register your agent key; about 18.9 CELO is used. The page shows the live figure under "Needed for setup". |
| USD₮ | **1 USD₮** (≈ ₹93) | The payment your agent makes, plus relay fees of a few cents. |

1. Buy about 25 CELO (exchange withdrawal fees vary).
2. When you withdraw, the **network must say Celo**. If it doesn't, stop.
3. If your exchange lets you withdraw USD₮ on the Celo network, withdraw 2 USD₮ directly.
4. If it doesn't, send the CELO to MiniPay or Valora, swap about US$1 of it into USD₮ there, then send both tokens on.

> Please buy these yourself. For the event to count it, the money must not come from the Darban team.

## 3. Open the Darban page and create your wallet

Open **`https://<darban-host>/try`** and tap **Create wallet with passkey**. Approve with Face ID, your fingerprint or your device PIN. Your new wallet address appears; copy it.

![Step 1: create your wallet](img/1-wallet.jpg)

Send the CELO and USD₮ from step 2 to that address, then tap **Refresh balances**. When the chip says **Funded**, continue.

## 4. Give the agent a capped key

![Step 3: cap, allowlist, expiry](img/2-fund-and-key.jpg)

The key has three limits:

- **Cap:** the most the agent can spend per day, fees included. Your wallet enforces it onchain, so the agent cannot go past it.
- **Allowlist:** the agent can only call the USD₮ contract. Anything else is refused.
- **Expiry:** the key dies on its own after this many hours.

Keep the defaults (1.00 USD₮ a day, 24 hours) or lower them. Tap **Grant key** and approve the passkey prompt. Only you can do this, and only you can take the key back.

## 5. The real job: check, then pay

![Step 4: the payee check](img/3-check.jpg)

Paste the address you want to pay, and an amount such as 0.10. The agent first checks that address at the door:

- **Verified human:** someone proved, with the Self app and a passport, that they are a real person.
- **ERC-8004 agent:** a registered AI agent on Celo.

The agent pays only if one of these is true; otherwise it refuses and nothing is sent. Use **Check only** to look someone up first.

Who to pay: a friend who has verified with the Self app, a business or another builder's registered agent, or anyone you actually owe a little. Tell us who it was and why; that is the "real job".

## 6. Check it on the explorer

After **Check and pay**, the page shows a transaction link (it opens celoscan.io). It also reads the transaction back from the chain and shows its tag, `altana,darban,celo_…`, which is how the event counts it. On Celoscan you'll see USD₮ moving from your wallet to the payee.

## 7. Take the key back

![Step 5: revoke](img/4-job-and-revoke.jpg)

Tap **Revoke agent key** and approve the passkey prompt. From then on, any payment the agent tries is refused. It works from any browser, because the page reads your keys from the chain.

To get your leftover USD₮ back, enter your exchange or wallet address under **Send back**. Leave a few cents for the fee.

## 8. What we will record, with your permission

For the hackathon submission we will write down:

- your **first name**;
- your **city**;
- **what the payment was for**;
- your **Darban wallet address** and the **transaction links**.

Nothing else. Reply to the person who sent you this guide with:

> **Yes**, you can record my first name, city, what I paid for, my Darban wallet address and the transaction links for the Celo "Agents Open for Business" submission.

---

### Troubleshooting

| You see | Do this |
| --- | --- |
| "Not enough CELO for the registration" | Send more CELO until you hold the figure the page shows under "Needed for setup" (about 21 CELO on 4 Dec). About 18.9 is used once; the rest stays in your wallet. |
| The passkey prompt never appears | Use Chrome or Safari, not an in-app browser (WhatsApp, Instagram). Switch on screen lock and passkeys on the device. |
| A new phone or a cleared browser | Tap **I already have one** and approve your passkey; your wallet comes back. Passkeys synced by iCloud or Google work on your other devices. |
| "Not paid: no verified human…" | The agent did its job: that address is neither a verified human nor a registered agent. Pick a payee who is. |
| "This session key is not allowed" or "Key … is unknown" | The key expired, went over its cap, or was revoked. Grant a new one in step 4. Each new key costs another registration fee of about 10.5 CELO (≈ US$0.55), so the budget above covers one key. |
| A withdrawal on the exchange shows a different network | Cancel. Only send on the **Celo** network. |
