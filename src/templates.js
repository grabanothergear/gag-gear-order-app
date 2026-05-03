import { config } from "./config.js";
import { dollars, escapeHtml } from "./utils.js";

function e(value) {
  return escapeHtml(value ?? "");
}

function dataScript(data = {}) {
  return `<script>window.GEAR_APP=${JSON.stringify(data).replaceAll("<", "\\u003c")};</script>`;
}

export function layout({ title, body, data = {}, bodyClass = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT@0,9..144,300..900,0..100;1,9..144,300..900,0..100&family=EB+Garamond:ital,wght@0,400..800;1,400..800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/public/styles.css">
</head>
<body class="${e(bodyClass)}">
${body}
${dataScript(data)}
<script src="/public/app.js" defer></script>
</body>
</html>`;
}

function registrationFor(offering = {}) {
  return {
    participantMode: "couple",
    primaryNameLabel: "His Name",
    secondaryNameLabel: "Her Name",
    secondaryEnabled: true,
    joinSectionLabel: "Yes, count us in",
    askTitle: "Let us know where you land.",
    askSubtitle: "No payment yet. Just a check-in, then we follow up personally.",
    quietTitle: "Yes - but we need to talk about cost",
    quietSubtitle: "Tell us quietly. We will find a way for you to be there.",
    sponsorTitle: "Yes - and we would like to sponsor another couple",
    sponsorSubtitle: "Help bring someone who could not otherwise come.",
    questionTitle: "I have a question first",
    declineTitle: "No - cannot make either weekend",
    optionWord: "weekend",
    capacityUnit: "couples",
    minimumPhrase: `${offering.capacityMin || 6} couples minimum`,
    caption: "For the couples who walked the Wilderness together, come back to the mountains.",
    contactLabel: "Wayne and Terina",
    ...offering.registration
  };
}

function hero(offering, eyebrow = "Save<span class=\"dot\"></span>The<span class=\"dot\"></span>Date") {
  const subtitle = offering.subtitle || offering.offeringType || "Hosted by Grab Another Gear";
  return `<div class="hero">
    <div class="eyebrow">${eyebrow}</div>
    <div class="hero-preheading">${e(offering.preheading)}</div>
    <h1 class="hero-title">${e(offering.heroTitle || "Reunion")}</h1>
    <p class="hero-feat"><span class="with">${e(subtitle)}</span></p>
    <p class="hero-loc">at ${e(offering.location || "Petty Creek Mountain Ranch")}</p>
  </div>`;
}

function labelWithTm(label) {
  if (String(label).toLowerCase() !== "grab another gear") return e(label);
  return `${e(label)}<span class="tm">&trade;</span>`;
}

function streams(offering) {
  const items = offering.streams?.length
    ? offering.streams
    : [
        { label: offering.track || "Grab Another Gear", teacher: offering.offeringType || "" },
        { label: "Petty Creek Mountain Ranch", teacher: offering.location || "" }
      ];
  return `<div class="streams">
    ${items
      .map(
        (item, index) => `${index ? '<div class="stream-divider"></div>' : ""}
        <div class="stream">
          <div class="stream-label">${labelWithTm(item.label)}</div>
          <div class="stream-teacher">${e(item.teacher)}</div>
        </div>`
      )
      .join("")}
  </div>`;
}

function datePills(offering) {
  return `<div class="date-pills">
    ${offering.dateOptions
      .map(
        (option) => `<div class="date-pill">
          <div class="date-pill-num">${e(option.label)}</div>
          <div class="date-pill-main">${e(option.display)}</div>
        </div>`
      )
      .join("")}
  </div>`;
}

function investmentStrip(offering) {
  const addOn = offering.addOn;
  return `<div class="investment-strip" aria-label="Event investment">
    <div class="investment-item">
      <span>Investment</span>
      <strong>${dollars(offering.price)}</strong>
      <small>${e(offering.priceUnit || "per registration")}</small>
    </div>
    <div class="investment-item">
      <span>Deposit</span>
      <strong>${dollars(offering.deposit)}</strong>
      <small>after the cohort is confirmed</small>
    </div>
    ${
      addOn
        ? `<div class="investment-item">
      <span>${e(addOn.label)}</span>
      <strong>${dollars(addOn.price)}</strong>
      <small>${e(addOn.description || "optional")}</small>
    </div>`
        : ""
    }
  </div>`;
}

function specialNote(offering) {
  const note =
    offering.specialNote ||
    offering.registration?.specialNote ||
    (offering.slug === "living-influence-reunion"
      ? "We want to make it possible for everyone to come. Bill's wife, Grace, will be joining us!"
      : "");
  if (!note) return "";
  return `<div class="special-note">
    <span>A note from Wayne &amp; Terina</span>
    <p>${e(note)}</p>
  </div>`;
}

function optionButton({ id, tone, title, subtitle, privateTag = false, full = false }) {
  return `<button class="option option-${tone}" type="button" data-choice="${e(id)}"${full ? " data-full=\"true\"" : ""}>
    <span class="option-icon" aria-hidden="true">${iconFor(tone)}</span>
    <span class="option-body">
      <span class="option-main">${title}${privateTag ? ' <span class="tag tag-private">Private</span>' : ""}</span>
      <span class="option-sub">${subtitle}</span>
    </span>
    <span class="option-arrow" aria-hidden="true">&rarr;</span>
  </button>`;
}

function iconFor(tone) {
  if (tone === "quiet") return `<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
  if (tone === "sponsor") return `<svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.7z"/></svg>`;
  if (tone === "q") return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`;
  if (tone === "no") return `<svg viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></svg>`;
  return `<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>`;
}

export function rsvpPage(offering, counts) {
  const [w1, w2] = offering.dateOptions;
  const reg = registrationFor(offering);
  const optionWord = reg.optionWord || "weekend";
  const meOrUs = reg.participantMode === "individual" ? "me" : "us";
  const ourOrMy = reg.participantMode === "individual" ? "my" : "our";
  const body = `<main class="frame">
    <section class="screen active" id="screen-landing">
      <article class="paper">
        ${hero(offering)}
        ${streams(offering)}
        ${datePills(offering)}
        ${investmentStrip(offering)}
        ${specialNote(offering)}
        <div class="ask">
          <div class="ask-eyebrow">Will You Join Us?</div>
          <div class="ask-title">${e(reg.askTitle)}</div>
          <div class="ask-sub">${e(reg.askSubtitle)}</div>
        </div>
        <div class="options">
          <div class="section-label">${e(reg.joinSectionLabel)}</div>
          ${optionButton({
            id: "yes-option-one",
            tone: "yes",
            title: counts.optionOneFull ? `${e(w1.label)} - Waitlist` : `Yes - ${e(w1.display)}`,
            subtitle: counts.optionOneFull
              ? `This ${e(optionWord)} is full, but we can hold ${e(ourOrMy)} place in line.`
              : `${e(w2.display)} does not work for ${e(meOrUs)}.`,
            full: counts.optionOneFull
          })}
          ${optionButton({
            id: "yes-option-two",
            tone: "yes",
            title: counts.optionTwoFull ? `${e(w2.label)} - Waitlist` : `Yes - ${e(w2.display)}`,
            subtitle: counts.optionTwoFull
              ? `This ${e(optionWord)} is full, but we can hold ${e(ourOrMy)} place in line.`
              : `${e(w1.display)} does not work for ${e(meOrUs)}.`,
            full: counts.optionTwoFull
          })}
          ${optionButton({
            id: "yes-either",
            tone: "yes",
            title: `Yes - either ${e(optionWord)} works`,
            subtitle: `Flexible. Whichever ${e(optionWord)} opens, ${reg.participantMode === "individual" ? "I am" : "we are"} in.`
          })}
          <div class="section-label">A quiet word</div>
          ${optionButton({
            id: "quiet-cost",
            tone: "quiet",
            title: e(reg.quietTitle),
            subtitle: e(reg.quietSubtitle),
            privateTag: true
          })}
          ${optionButton({
            id: "sponsor",
            tone: "sponsor",
            title: e(reg.sponsorTitle),
            subtitle: e(reg.sponsorSubtitle),
            privateTag: true
          })}
          <div class="section-label">Other</div>
          ${optionButton({
            id: "question",
            tone: "q",
            title: e(reg.questionTitle),
            subtitle: `Send a note to ${e(reg.contactLabel)}.`
          })}
          ${optionButton({
            id: "no",
            tone: "no",
            title: e(reg.declineTitle),
            subtitle: `Stay in touch about future ${e(offering.track || "Grab Another Gear")} gatherings.`
          })}
        </div>
        <div class="cohort-note">
          This Gear Order is built for <span class="em">${e(reg.minimumPhrase)}</span>.<br>
          Current soft count: ${counts.optionOne}/${offering.capacityMax} ${e(reg.capacityUnit)} for ${e(w1.label)} and ${counts.optionTwo}/${offering.capacityMax} ${e(reg.capacityUnit)} for ${e(w2.label)}.
        </div>
      </article>
      <p class="caption">${e(reg.caption)}</p>
    </section>

    ${yesForm(offering)}
    ${quietForm(offering)}
    ${sponsorForm(offering)}
    ${questionForm(offering)}
    ${declineForm(offering)}
    ${thanksScreens(offering)}
  </main>`;

  return layout({
    title: `${offering.name} RSVP`,
    body,
    data: { page: "rsvp", offering, counts },
    bodyClass: "public-page"
  });
}

function backButton(label = "Back") {
  return `<button class="back" type="button" data-screen="landing">&larr; ${label}</button>`;
}

function participantFields(offering, options = {}) {
  const reg = registrationFor(offering);
  const prefix = options.prefix || "contact";
  const primaryLabel = options.primaryLabel || reg.primaryNameLabel || "Your Name";
  const secondaryLabel = options.secondaryLabel || reg.secondaryNameLabel || "Second Name";
  const primary = `<div class="field">
      <label class="field-label" for="${e(prefix)}-hisName">${e(primaryLabel)}</label>
      <input id="${e(prefix)}-hisName" name="hisName" class="field-input" autocomplete="name" placeholder="First and last">
    </div>`;
  const secondary =
    reg.secondaryEnabled === false
      ? ""
      : `<div class="field">
      <label class="field-label" for="${e(prefix)}-herName">${e(secondaryLabel)}</label>
      <input id="${e(prefix)}-herName" name="herName" class="field-input" autocomplete="name" placeholder="First and last">
    </div>`;
  return `${secondary ? `<div class="field-row">${primary}${secondary}</div>` : primary}
  <div class="field">
    <label class="field-label" for="${e(prefix)}-email">Email</label>
    <input id="${e(prefix)}-email" name="email" type="email" class="field-input" autocomplete="email" placeholder="you@email.com">
  </div>
  <div class="field">
    <label class="field-label" for="${e(prefix)}-phone">Mobile</label>
    <input id="${e(prefix)}-phone" name="phone" type="tel" class="field-input" autocomplete="tel" placeholder="(555) 555-5555">
  </div>`;
}

function yesForm(offering) {
  const reg = registrationFor(offering);
  const optionWord = reg.optionWord || "weekend";
  return `<section class="screen" id="screen-yes">
    <article class="paper">
      ${backButton("Change my answer")}
      <h2 class="form-title">We are so glad.</h2>
      <p class="form-subtitle">You are in for <strong id="yes-weekend-text">${e(offering.dateOptions[0].label)}</strong>. Just need a few details.</p>
      <form class="live-form" data-endpoint="/api/gear-rsvp" data-thanks="thanks-yes">
        <input type="hidden" name="slug" value="${e(offering.slug)}">
        <input type="hidden" name="responseType" value="Yes Primary">
        <input type="hidden" name="weekendChoice" value="Option 1">
        <input type="hidden" name="flexOk" value="false">
        ${participantFields(offering, { prefix: "yes" })}
        <div class="field">
          <label class="field-label" for="yes-note">Anything you want us to know?</label>
          <textarea id="yes-note" name="note" class="field-textarea" placeholder="Optional: dietary needs, travel notes, people you would love to see there."></textarea>
        </div>
        <button class="submit-btn" type="submit">Send to ${e(reg.contactLabel)}</button>
        <p class="privacy-note">No payment yet. Once this ${e(optionWord)} is ready, we send a secure deposit link.</p>
      </form>
    </article>
  </section>`;
}

function quietForm(offering) {
  const reg = registrationFor(offering);
  return `<section class="screen" id="screen-quiet">
    <article class="paper">
      ${backButton()}
      <h2 class="form-title">No shame in this.</h2>
      <p class="form-subtitle">If finances are the only thing keeping you from being here, tell us. This goes only to ${e(reg.contactLabel)}.</p>
      <form class="live-form" data-endpoint="/api/gear-quiet-cost" data-thanks="thanks-quiet">
        <input type="hidden" name="slug" value="${e(offering.slug)}">
        <input type="hidden" name="responseType" value="Quiet Cost">
        ${participantFields(offering, { prefix: "quiet" })}
        <label class="field-label">Which ${e(reg.optionWord || "weekend")} would work?</label>
        <div class="check-grid">
          <label class="check"><input type="radio" name="weekendChoice" value="Option 1"> <span>${e(offering.dateOptions[0].display)}</span></label>
          <label class="check"><input type="radio" name="weekendChoice" value="Option 2"> <span>${e(offering.dateOptions[1].display)}</span></label>
          <label class="check"><input type="radio" name="weekendChoice" value="Either" checked> <span>Either works</span></label>
        </div>
        <div class="field">
          <label class="field-label" for="possible">What feels possible?</label>
          <textarea id="possible" name="note" class="field-textarea" placeholder="No wrong answer. Whatever you can share toward the ${dollars(offering.price)}."></textarea>
        </div>
        <button class="submit-btn" type="submit">Send privately to ${e(reg.contactLabel)}</button>
        <p class="privacy-note">Only ${e(reg.contactLabel)} sees this. It is not visible to the group.</p>
      </form>
    </article>
  </section>`;
}

function singularUnit(offering) {
  const unit = registrationFor(offering).capacityUnit || "people";
  if (unit === "people") return "person";
  if (unit.endsWith("ies")) return `${unit.slice(0, -3)}y`;
  if (unit.endsWith("s")) return unit.slice(0, -1);
  return unit;
}

function sponsorAmountOptions(offering) {
  const deposit = Number(offering.deposit || 500);
  const full = Number(offering.price || 2500);
  const half = Math.round(full / 2);
  const unit = singularUnit(offering);
  const options = [
    { amount: deposit, label: "deposit for one" },
    { amount: half, label: `half a ${unit}`, selected: true },
    { amount: full, label: `a full ${unit}` }
  ];
  return options
    .map(
      (item) => `<label class="radio-option${item.selected ? " selected" : ""}">
        <input type="radio" name="sponsorAmount" value="${item.amount}"${item.selected ? " checked" : ""}>
        <span class="radio-amount">${dollars(item.amount)}</span><span class="radio-label">${e(item.label)}</span>
      </label>`
    )
    .join("");
}

function sponsorForm(offering) {
  const reg = registrationFor(offering);
  return `<section class="screen" id="screen-sponsor">
    <article class="paper">
      ${backButton()}
      <h2 class="form-title">Thank you.</h2>
      <p class="form-subtitle">Tell us how you would like to give and we will match it with care.</p>
      <form class="live-form" data-endpoint="/api/gear-sponsor" data-thanks="thanks-sponsor">
        <input type="hidden" name="slug" value="${e(offering.slug)}">
        <input type="hidden" name="responseType" value="Sponsor">
        ${participantFields(offering, { prefix: "sponsor", primaryLabel: "Your Name", secondaryLabel: "Spouse / Partner Name" })}
        <label class="field-label">Contribution</label>
        <div class="radio-group">
          ${sponsorAmountOptions(offering)}
        </div>
        <div class="field">
          <label class="field-label" for="sponsor-note">Optional note</label>
          <textarea id="sponsor-note" name="note" class="field-textarea" placeholder="A name to nominate, a word of welcome, or anonymity preference."></textarea>
        </div>
        <button class="submit-btn gold" type="submit">Pledge Privately</button>
        <p class="privacy-note">No payment processed yet. We send a secure Stripe link after the match.</p>
      </form>
    </article>
  </section>`;
}

function questionForm(offering) {
  const reg = registrationFor(offering);
  return `<section class="screen" id="screen-question">
    <article class="paper">
      ${backButton()}
      <h2 class="form-title">What is on your mind?</h2>
      <p class="form-subtitle">Send it over. ${e(reg.contactLabel)} will reply personally.</p>
      <form class="live-form" data-endpoint="/api/gear-question" data-thanks="thanks-q">
        <input type="hidden" name="slug" value="${e(offering.slug)}">
        <input type="hidden" name="responseType" value="Question">
        ${participantFields(offering, { prefix: "question", primaryLabel: "Your Name", secondaryLabel: "Spouse / Partner Name" })}
        <div class="field">
          <label class="field-label" for="questionText">Your Question</label>
          <textarea id="questionText" name="questionText" class="field-textarea" required placeholder="Ask away: logistics, flow, lodging, the work itself, anything."></textarea>
        </div>
        <button class="submit-btn" type="submit">Send to ${e(reg.contactLabel)}</button>
      </form>
    </article>
  </section>`;
}

function declineForm(offering) {
  const reg = registrationFor(offering);
  const futureLabel = reg.participantMode === "individual" ? "Keep me" : "Keep us";
  return `<section class="screen" id="screen-no">
    <article class="paper">
      ${backButton()}
      <h2 class="form-title">Understood.</h2>
      <p class="form-subtitle">No pressure. We are grateful you considered it.</p>
      <form class="live-form" data-endpoint="/api/gear-decline" data-thanks="thanks-no">
        <input type="hidden" name="slug" value="${e(offering.slug)}">
        <input type="hidden" name="responseType" value="Decline">
        <div class="field-row">
          <div class="field">
            <label class="field-label" for="declineName">Your Name</label>
            <input id="declineName" name="hisName" class="field-input" placeholder="So we know who to keep in mind">
          </div>
          <div class="field">
            <label class="field-label" for="declineEmail">Email</label>
            <input id="declineEmail" name="email" type="email" class="field-input" placeholder="Optional">
          </div>
        </div>
        <label class="check"><input type="checkbox" name="futureEventsOptIn" checked> <span>${e(futureLabel)} on the list for future ${e(offering.track || "Grab Another Gear")} gatherings.</span></label>
        <div class="field">
          <label class="field-label" for="declineNote">Anything you would like to share?</label>
          <textarea id="declineNote" name="declineNote" class="field-textarea" placeholder="Completely optional."></textarea>
        </div>
        <button class="submit-btn" type="submit">Send</button>
      </form>
    </article>
  </section>`;
}

function thanksScreens(offering) {
  const reg = registrationFor(offering);
  const optionWord = reg.optionWord || "weekend";
  const screens = [
    ["thanks-yes", "You are on the list.", `We will reach back out as soon as this ${optionWord} is ready.`, "Hold the dates. We will handle the rest."],
    ["thanks-quiet", "Got it.", `${reg.contactLabel} will reach out personally.`, "No one else sees this. The door is open."],
    ["thanks-sponsor", "Thank you.", "Your pledge is logged. We will match you with care and send the secure gift link.", "This is what makes a cohort what it is."],
    ["thanks-q", "Sent.", `${reg.contactLabel} gets a note right away. Reply coming soon.`, ""],
    ["thanks-no", "Thank you.", "We will keep you in the loop on what is coming next.", "The door stays open."]
  ];
  return screens
    .map(
      ([id, title, text, italic]) => `<section class="screen" id="screen-${id}">
        <article class="paper">
          <div class="success-icon" aria-hidden="true">${iconFor(id === "thanks-sponsor" ? "sponsor" : "yes")}</div>
          <div class="success-text">
            <h2 class="form-title center">${e(title)}</h2>
            <p>${e(text)}</p>
            ${italic ? `<p class="italic">${e(italic)}</p>` : ""}
            <button class="submit-btn" type="button" data-screen="landing">Done</button>
          </div>
        </article>
      </section>`
    )
    .join("");
}

export function paymentPage({ offering, order, token }) {
  const reg = registrationFor(offering);
  const [w1, w2] = offering.dateOptions;
  const chosen = order.weekendChoice === "Option 2" ? w2 : order.weekendChoice === "Either" ? null : w1;
  const primaryName = order.hisName || "Friend";
  const secondaryName = reg.secondaryEnabled === false ? "" : order.herName;
  const checkoutLabel = reg.participantMode === "individual" ? "Secure My Spot" : "Secure Our Spot";
  const addon = offering.addOn || null;
  const body = `<main class="frame payment-frame">
    <section class="screen active">
      <article class="paper">
        ${hero(offering, "Gear<span class=\"dot\"></span>Order")}
        <div class="payment-intro">
          <div class="ask-title">${e(primaryName)}${secondaryName ? ` &amp; ${e(secondaryName)}` : ""}</div>
          <p class="form-subtitle">Your personalized Gear Order link is ready.</p>
          <div class="facts">
            <div class="fact"><div class="fact-label">${e(reg.optionWord || "Weekend")}</div><div class="fact-value">${chosen ? e(chosen.display) : `Either ${e(reg.optionWord || "weekend")}`}</div></div>
            <div class="fact"><div class="fact-label">Investment</div><div class="fact-value">${dollars(offering.price)}</div></div>
          </div>
        </div>
        <form id="checkout-form">
          <input type="hidden" name="token" value="${e(token)}">
          <label class="field-label">Choose payment plan</label>
          <div class="pay-options">
            ${paymentOptions(offering)}
          </div>
          ${
            addon
              ? `<label class="check extra-line"><input type="checkbox" name="extraNight"> <span>Add ${e(addon.label)} - ${dollars(addon.price)}${addon.description ? `, ${e(addon.description)}` : ""}.</span></label>`
              : ""
          }
          <div class="summary" id="payment-summary"></div>
          <button class="submit-btn" type="submit">${e(checkoutLabel)} <span class="small" id="payment-due">${dollars(offering.deposit)} charged today via Stripe</span></button>
          <p class="trust-line">Secure checkout powered by Stripe. Your spot is held when the deposit clears.</p>
        </form>
      </article>
    </section>
  </main>`;
  return layout({
    title: `${offering.name} Gear Order`,
    body,
    data: { page: "payment", offering, order, token },
    bodyClass: "public-page"
  });
}

function installmentText(offering) {
  const installments = Array.isArray(offering.installments) && offering.installments.length ? offering.installments : [];
  if (installments.length) return installments.map((amount) => dollars(amount)).join(", ");
  const balance = Number(offering.price || 0) - Number(offering.deposit || 0);
  return dollars(balance);
}

function paymentOptions(offering) {
  const deposit = Number(offering.deposit || 500);
  const base = Number(offering.price || 2500);
  const installmentCount = Array.isArray(offering.installments) ? offering.installments.length : Number(offering.installmentCount || 0);
  const options = [];
  if (installmentCount > 0) {
    options.push(
      paymentOption(
        "deposit-monthly",
        `${dollars(deposit)} deposit + ${installmentCount} monthly payments`,
        `${dollars(deposit)} today, then ${installmentText(offering)}`,
        true
      )
    );
  }
  options.push(
    paymentOption("deposit-at-event", `${dollars(deposit)} deposit + balance at check-in`, `${dollars(deposit)} today, ${dollars(base - deposit)} upon arrival`, !options.length)
  );
  options.push(paymentOption("full", "Pay in full today", `${dollars(base)} charged now`));
  return options.join("");
}

function paymentOption(value, title, subtitle, selected = false) {
  return `<label class="pay-option${selected ? " selected" : ""}">
    <input type="radio" name="plan" value="${e(value)}"${selected ? " checked" : ""}>
    <span class="pay-text"><span class="pay-main">${e(title)}</span><span class="pay-sub">${e(subtitle)}</span></span>
    ${selected ? '<span class="pay-badge">Popular</span>' : ""}
  </label>`;
}

export function invalidPaymentPage(offering, reason = "expired") {
  const body = `<main class="frame">
    <article class="paper">
      ${hero(offering || { preheading: "Grab Another Gear", heroTitle: "Link", location: "Petty Creek Mountain Ranch" }, "Gear<span class=\"dot\"></span>Order")}
      <div class="success-text">
        <h2 class="form-title center">This link needs a refresh.</h2>
        <p>The payment link is ${e(reason)}. Contact Wayne and he can send a fresh one.</p>
        <a class="submit-btn link-btn" href="/gear/${e(offering?.slug || "living-influence-reunion")}/rsvp">Back to RSVP</a>
      </div>
    </article>
  </main>`;
  return layout({ title: "Payment link expired", body, bodyClass: "public-page" });
}

export function successPage(offering) {
  const reg = registrationFor(offering);
  const body = `<main class="frame">
    <article class="paper">
      ${hero(offering, "Confirmed<span class=\"dot\"></span>Gear<span class=\"dot\"></span>Order")}
      <div class="success-text">
        <h2 class="form-title center">You are in.</h2>
        <p>${e(reg.contactLabel)} has your Gear Order. A confirmation email is on the way.</p>
        <p class="italic">${e(reg.caption)}</p>
        <a class="submit-btn link-btn" href="/gear/${e(offering.slug)}/rsvp">Back to the invitation</a>
      </div>
    </article>
  </main>`;
  return layout({ title: `${offering.name} Confirmation`, body, bodyClass: "public-page" });
}

export function sponsoredEventsPage(offerings) {
  const body = `<main class="site-shell">
    <section class="site-band">
      <div class="site-heading">
        <p class="eyebrow">Grab Another Gear<span class="tm">&trade;</span></p>
        <h1>Sponsored Events</h1>
        <p>Hosted gatherings at Petty Creek Mountain Ranch.</p>
      </div>
      <div class="event-list">
        ${offerings
          .map(
            (offering) => `<a class="event-row" href="/gear/${e(offering.slug)}/rsvp">
              <span>
                <strong>${e(offering.name)}</strong>
                <small>${e(offering.preheading)} · ${e(offering.location)}</small>
              </span>
              <span>${e(offering.dateOptions?.[0]?.display || "")}</span>
            </a>`
          )
          .join("")}
      </div>
    </section>
  </main>`;
  return layout({ title: "Sponsored Events", body, data: { page: "events" } });
}

export function loginPage(message = "") {
  const body = `<main class="admin-shell login-shell">
    <section class="admin-card narrow">
      <p class="admin-kicker">Gear Order Admin</p>
      <h1>Magic link login</h1>
      <p>Enter Wayne's admin email and this app sends a one-time link.</p>
      ${message ? `<p class="notice">${e(message)}</p>` : ""}
      <form id="login-form">
        <label class="field-label" for="admin-email">Email</label>
        <input id="admin-email" name="email" type="email" class="field-input" value="${e(config.adminEmail)}">
        <button class="admin-button" type="submit">Send Magic Link</button>
      </form>
      <div id="login-result"></div>
    </section>
  </main>`;
  return layout({ title: "Gear Admin Login", body, data: { page: "admin-login" }, bodyClass: "admin-page" });
}

export function adminPage({ offerings, offering, counts, groups, orders }) {
  const body = `<main class="admin-shell">
    <header class="admin-header">
      <div>
        <p class="admin-kicker">Grab Another Gear<span class="tm">&trade;</span></p>
        <h1>Gear Order Dashboard</h1>
      </div>
      <a class="admin-link" href="/gear/${e(offering.slug)}/rsvp">Open RSVP</a>
    </header>
    <section class="metric-grid">
      <div class="metric"><span>${counts.optionOne}/${offering.capacityMax}</span><small>${e(offering.dateOptions[0].label)} soft count</small></div>
      <div class="metric"><span>${counts.optionTwo}/${offering.capacityMax}</span><small>${e(offering.dateOptions[1].label)} soft count</small></div>
      <div class="metric"><span>${dollars(counts.revenueBooked)}</span><small>Revenue booked</small></div>
      <div class="metric"><span>${groups.needsWayne.length}</span><small>Needs Wayne</small></div>
    </section>
    <section class="admin-grid">
      <article class="admin-card">
        <h2>Live Offerings</h2>
        ${offerings
          .map(
            (item) => `<div class="admin-row">
              <span><strong>${e(item.name)}</strong><small>${e(item.status)} · /gear/${e(item.slug)}</small></span>
              <a href="/gear/admin?slug=${e(item.slug)}">Manage</a>
            </div>`
          )
          .join("")}
      </article>
      <article class="admin-card">
        <h2>Needs Wayne</h2>
        ${orderList(groups.needsWayne)}
      </article>
      <article class="admin-card wide">
        <h2>Send Payment Link</h2>
        ${groups.paymentReady.length ? paymentReadyTable(groups.paymentReady) : "<p class=\"muted\">No soft RSVPs are waiting on a payment link yet.</p>"}
      </article>
      <article class="admin-card">
        <h2>This Week's RSVPs</h2>
        ${orderList(groups.recent)}
      </article>
      <article class="admin-card">
        <h2>Sponsor Matching</h2>
        <p class="muted">${groups.sponsors.length} sponsor pledges · ${groups.scholarship.length} quiet-cost requests.</p>
        ${orderList([...groups.sponsors, ...groups.scholarship])}
      </article>
    </section>
    <section class="admin-card">
      <h2>All Orders</h2>
      ${ordersTable(orders)}
    </section>
  </main>`;
  return layout({
    title: "Gear Order Dashboard",
    body,
    data: { page: "admin", offering },
    bodyClass: "admin-page"
  });
}

function orderList(orders) {
  if (!orders.length) return '<p class="muted">Nothing here right now.</p>';
  return `<div class="compact-list">${orders
    .slice(0, 8)
    .map(
      (order) => `<div class="compact-item">
        <strong>${e(order.name || order.email || "Unnamed")}</strong>
        <small>${e(order.status)} · ${e(order.weekendChoice || "N/A")}</small>
      </div>`
    )
    .join("")}</div>`;
}

function paymentReadyTable(orders) {
  return `<div class="admin-table">${orders
    .map(
      (order) => `<div class="admin-row payment-row">
        <span><strong>${e(order.name || order.email)}</strong><small>${e(order.email)} · ${e(order.weekendChoice)}</small></span>
        <button class="admin-button small" type="button" data-payment-link="${e(order.id)}">Create Link</button>
      </div>`
    )
    .join("")}</div><div id="payment-link-result" class="notice-area"></div>`;
}

function ordersTable(orders) {
  if (!orders.length) return '<p class="muted">No orders yet. Submit a test RSVP to see the system breathe.</p>';
  return `<div class="orders-table">
    <div class="orders-head"><span>Name</span><span>Status</span><span>Weekend</span><span>Paid</span></div>
    ${orders
      .map(
        (order) => `<div class="orders-row">
          <span>${e(order.name || order.email || "Unnamed")}</span>
          <span>${e(order.status)}</span>
          <span>${e(order.weekendChoice || "N/A")}</span>
          <span>${dollars(order.amountPaid || 0)}</span>
        </div>`
      )
      .join("")}
  </div>`;
}

export function notFoundPage() {
  return layout({
    title: "Not Found",
    body: `<main class="frame"><article class="paper"><h1 class="form-title center">Not found.</h1><p class="success-text center">That Gear Order page is not available.</p></article></main>`,
    bodyClass: "public-page"
  });
}

export function errorPage(message) {
  return layout({
    title: "Something needs attention",
    body: `<main class="frame"><article class="paper"><h1 class="form-title center">Something needs attention.</h1><p class="success-text center">${e(message)}</p></article></main>`,
    bodyClass: "public-page"
  });
}
