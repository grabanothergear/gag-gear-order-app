(function () {
  const state = window.GEAR_APP || {};

  function $(selector, root = document) {
    return root.querySelector(selector);
  }

  function $all(selector, root = document) {
    return Array.from(root.querySelectorAll(selector));
  }

  function showScreen(id) {
    $all(".screen").forEach((screen) => screen.classList.remove("active"));
    const target = $(`#screen-${id}`);
    if (target) target.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function formToJson(form) {
    const formData = new FormData(form);
    const payload = {};
    for (const [key, value] of formData.entries()) {
      if (payload[key] !== undefined) {
        payload[key] = Array.isArray(payload[key]) ? [...payload[key], value] : [payload[key], value];
      } else {
        payload[key] = value;
      }
    }
    $all('input[type="checkbox"]', form).forEach((input) => {
      payload[input.name] = input.checked;
    });
    return payload;
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      button.dataset.originalText = button.innerHTML;
      button.disabled = true;
      button.innerHTML = label || "Sending...";
    } else {
      button.disabled = false;
      if (button.dataset.originalText) button.innerHTML = button.dataset.originalText;
    }
  }

  function displayError(form, message) {
    let notice = $(".notice", form);
    if (!notice) {
      notice = document.createElement("p");
      notice.className = "notice";
      form.appendChild(notice);
    }
    notice.textContent = message || "Something did not go through. Please try again.";
  }

  function bindScreens() {
    $all("[data-screen]").forEach((button) => {
      button.addEventListener("click", () => showScreen(button.dataset.screen));
    });

    $all("[data-choice]").forEach((button) => {
      button.addEventListener("click", () => pickOption(button.dataset.choice, button.dataset.full === "true"));
    });
  }

  function pickOption(choice, full) {
    const offering = state.offering || {};
    const registration = offering.registration || {};
    const optionWord = registration.optionWord || "weekend";
    const options = offering.dateOptions || [];
    const yesForm = $('#screen-yes form');
    const weekendText = $("#yes-weekend-text");
    const optionOneChoice = choice === "yes-option-one" || choice === "yes-july";
    const optionTwoChoice = choice === "yes-option-two" || choice === "yes-august";

    if (optionOneChoice || optionTwoChoice || choice === "yes-either") {
      const responseType = choice === "yes-either" ? "Yes Alternate" : "Yes Primary";
      const weekendChoice = optionTwoChoice ? "Option 2" : choice === "yes-either" ? "Either" : "Option 1";
      const flexOk = choice === "yes-either" ? "true" : "false";
      if (yesForm) {
        yesForm.responseType.value = responseType;
        yesForm.weekendChoice.value = weekendChoice;
        yesForm.flexOk.value = flexOk;
        let notes = yesForm.querySelector('[name="wayneNotes"]');
        if (!notes) {
          notes = document.createElement("input");
          notes.type = "hidden";
          notes.name = "wayneNotes";
          yesForm.appendChild(notes);
        }
        notes.value = full ? `Submitted from a full-${optionWord} waitlist state.` : "";
      }
      if (weekendText) {
        if (choice === "yes-either") weekendText.textContent = `Either ${optionWord}`;
        if (optionOneChoice) weekendText.textContent = options[0]?.display || "Option One";
        if (optionTwoChoice) weekendText.textContent = options[1]?.display || "Option Two";
      }
      showScreen("yes");
      return;
    }

    if (choice === "quiet-cost") showScreen("quiet");
    if (choice === "sponsor") showScreen("sponsor");
    if (choice === "question") showScreen("question");
    if (choice === "no") showScreen("no");
  }

  function bindLiveForms() {
    $all(".live-form").forEach((form) => {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = form.querySelector('[type="submit"]');
        setBusy(button, true);
        try {
          const response = await fetch(form.dataset.endpoint, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(formToJson(form))
          });
          const payload = await response.json();
          if (!response.ok || !payload.ok) throw new Error(payload.error || "Submission failed");
          showScreen(form.dataset.thanks || "landing");
        } catch (error) {
          displayError(form, error.message);
        } finally {
          setBusy(button, false);
        }
      });
    });
  }

  function bindSelectableCards() {
    $all(".radio-option, .pay-option").forEach((label) => {
      label.addEventListener("click", () => {
        const input = $("input", label);
        if (!input) return;
        const name = input.name;
        $all(`input[name="${name}"]`).forEach((other) => {
          other.closest(".radio-option, .pay-option")?.classList.toggle("selected", other === input);
        });
        input.checked = true;
        if (state.page === "payment") updatePaymentSummary();
      });
    });

    $all('#checkout-form input[name="extraNight"]').forEach((input) => {
      input.addEventListener("change", updatePaymentSummary);
    });
  }

  function money(value) {
    return `$${Number(value || 0).toLocaleString("en-US")}`;
  }

  function currentPayment() {
    const offering = state.offering || {};
    const plan = $('#checkout-form input[name="plan"]:checked')?.value || "deposit-monthly";
    const extraNight = Boolean($('#checkout-form input[name="extraNight"]')?.checked);
    const base = Number(offering.price || 2500);
    const deposit = Number(offering.deposit || 500);
    const addon = extraNight ? Number(offering.addOn?.price || 250) : 0;
    const installments = Array.isArray(offering.installments) ? offering.installments : [];
    const installmentText = installments.length
      ? `Then ${installments.map(money).join(", ")}`
      : `${money(base - deposit)} due later`;
    const total = base + addon;
    if (plan === "full") return { plan, extraNight, total, due: total, subtext: "Paid in full" };
    if (plan === "deposit-at-event") {
      return { plan, extraNight, total, due: deposit + addon, subtext: `${money(base - deposit)} due at check-in` };
    }
    return { plan, extraNight, total, due: deposit + addon, subtext: installmentText };
  }

  function updatePaymentSummary() {
    const summary = $("#payment-summary");
    if (!summary) return;
    const payment = currentPayment();
    summary.innerHTML = `
      <div class="summary-row"><span>${state.offering?.name || "Gear Order"}</span><span>${money(state.offering?.price || 2500)}</span></div>
      ${payment.extraNight ? `<div class="summary-row"><span>${state.offering?.addOn?.label || "Add-on"}</span><span>${money(state.offering?.addOn?.price || 250)}</span></div>` : ""}
      <div class="summary-row total"><span>Total</span><span>${money(payment.total)}</span></div>
      <div class="summary-row due"><span>Due today</span><span>${money(payment.due)}</span></div>
      <div class="summary-row"><span>${payment.subtext}</span><span></span></div>
    `;
    const due = $("#payment-due");
    if (due) due.textContent = `${money(payment.due)} charged today via Stripe`;
  }

  function bindCheckout() {
    const form = $("#checkout-form");
    if (!form) return;
    updatePaymentSummary();
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      setBusy(button, true, "Opening Stripe...");
      try {
        const payment = currentPayment();
        const response = await fetch("/api/checkout-session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            token: form.token.value,
            plan: payment.plan,
            extraNight: payment.extraNight
          })
        });
        const payload = await response.json();
        if (!response.ok || !payload.ok) throw new Error(payload.error || "Checkout failed");
        window.location.href = payload.url;
      } catch (error) {
        displayError(form, error.message);
        setBusy(button, false);
      }
    });
  }

  function bindLogin() {
    const form = $("#login-form");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector("button");
      const result = $("#login-result");
      setBusy(button, true);
      try {
        const response = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(formToJson(form))
        });
        const payload = await response.json();
        if (!response.ok || !payload.ok) throw new Error(payload.error || "Login failed");
        result.innerHTML = `<p class="notice">Magic link ready: <a href="${payload.link}">${payload.link}</a></p>`;
      } catch (error) {
        result.innerHTML = `<p class="notice">${error.message}</p>`;
      } finally {
        setBusy(button, false);
      }
    });
  }

  function bindAdmin() {
    $all("[data-payment-link]").forEach((button) => {
      button.addEventListener("click", async () => {
        const result = $("#payment-link-result");
        setBusy(button, true, "Creating...");
        try {
          const response = await fetch("/api/send-payment-link", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ orderId: button.dataset.paymentLink })
          });
          const payload = await response.json();
          if (!response.ok || !payload.ok) throw new Error(payload.error || "Could not create link");
          if (result) {
            result.innerHTML = `<p class="notice">Payment link: <a href="${payload.link}">${payload.link}</a></p>`;
          }
        } catch (error) {
          if (result) result.innerHTML = `<p class="notice">${error.message}</p>`;
        } finally {
          setBusy(button, false);
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindScreens();
    bindLiveForms();
    bindSelectableCards();
    bindCheckout();
    bindLogin();
    bindAdmin();
  });
})();
