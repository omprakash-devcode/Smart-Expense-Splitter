
const STORAGE_KEY = "smartExpenseSplitterData";

let appData = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
    groupName: "My Group",
    members: [],
    expenses: [],
    paidSettlements: []
};

const groupNameInput = document.getElementById("groupName");
const memberNameInput = document.getElementById("memberName");
const expenseTitleInput = document.getElementById("expenseTitle");
const expenseAmountInput = document.getElementById("expenseAmount");
const paidBySelect = document.getElementById("paidBy");
const splitTypeSelect = document.getElementById("splitType");

groupNameInput.value = appData.groupName;

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

function formatMoney(amount) {
    return "₹" + amount.toFixed(2);
}

function addMember() {
    const name = memberNameInput.value.trim();

    if (!name) {
        alert("Please enter a member name.");
        return;
    }

    if (appData.members.some(member =>
        member.name.toLowerCase() === name.toLowerCase()
    )) {
        alert("This member already exists.");
        return;
    }

    appData.members.push({
        id: Date.now().toString() + Math.random(),
        name: name
    });

    memberNameInput.value = "";

    saveData();
    renderAll();
}

function removeMember(id) {
    const hasExpenses = appData.expenses.some(expense =>
        expense.paidBy === id ||
        expense.shares.some(share => share.memberId === id)
    );

    if (hasExpenses) {
        alert("This member has expense records. You cannot remove them.");
        return;
    }

    appData.members = appData.members.filter(member => member.id !== id);

    saveData();
    renderAll();
}

function renderMembers() {
    const memberList = document.getElementById("memberList");

    memberList.innerHTML = "";

    appData.members.forEach(member => {
        const li = document.createElement("li");

        const name = document.createElement("span");
        name.textContent = member.name;

        const button = document.createElement("button");
        button.textContent = "Remove";
        button.className = "delete-btn";
        button.addEventListener("click", () => removeMember(member.id));

        li.append(name, button);
        memberList.appendChild(li);
    });

    paidBySelect.innerHTML = '<option value="">Select member</option>';

    appData.members.forEach(member => {
        const option = document.createElement("option");
        option.value = member.id;
        option.textContent = member.name;
        paidBySelect.appendChild(option);
    });

    document.getElementById("totalMembers").textContent =
        appData.members.length;
}

function renderParticipants() {
    const container = document.getElementById("participants");

    const previouslySelected = [
        ...container.querySelectorAll("input:checked")
    ].map(input => input.value);

    container.innerHTML = "";

    appData.members.forEach(member => {
        const label = document.createElement("label");

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = member.id;

        checkbox.checked = previouslySelected.length
            ? previouslySelected.includes(member.id)
            : true;

        checkbox.addEventListener("change", renderCustomShareInputs);

        label.append(checkbox, document.createTextNode(member.name));
        container.appendChild(label);
    });

    renderCustomShareInputs();
}

function renderCustomShareInputs() {
    const container = document.getElementById("customShares");

    container.innerHTML = "";

    if (splitTypeSelect.value !== "custom") {
        return;
    }

    const selectedMembers = getSelectedMembers();

    selectedMembers.forEach(member => {
        const row = document.createElement("div");
        row.className = "custom-share-row";

        const name = document.createElement("span");
        name.textContent = member.name;

        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.step = "0.01";
        input.placeholder = "Share amount";
        input.dataset.memberId = member.id;

        row.append(name, input);
        container.appendChild(row);
    });
}

function getSelectedMembers() {
    const selectedIds = [
        ...document.querySelectorAll("#participants input:checked")
    ].map(input => input.value);

    return appData.members.filter(member =>
        selectedIds.includes(member.id)
    );
}

function addExpense() {
    const title = expenseTitleInput.value.trim();
    const amount = Math.round(Number(expenseAmountInput.value) * 100);
    const paidBy = paidBySelect.value;
    const participants = getSelectedMembers();

    if (!title || !Number.isFinite(amount) || amount <= 0 || !paidBy) {
        alert("Please enter valid expense details.");
        return;
    }

    if (participants.length === 0) {
        alert("Select at least one participant.");
        return;
    }

    const participantIds = participants.map(member => member.id);

    if (!participantIds.includes(paidBy)) {
        alert("The payer must be included in the split.");
        return;
    }

    let shares = [];

    if (splitTypeSelect.value === "equal") {
        const baseShare = Math.floor(amount / participants.length);
        let remainder = amount % participants.length;

        shares = participants.map(member => {
            const share = baseShare + (remainder > 0 ? 1 : 0);
            remainder--;

            return {
                memberId: member.id,
                amount: share
            };
        });
    } else {
        const inputs = [
            ...document.querySelectorAll("#customShares input")
        ];

        shares = inputs.map(input => ({
            memberId: input.dataset.memberId,
            amount: Math.round(Number(input.value) * 100)
        }));

        if (shares.some(share =>
            !Number.isFinite(share.amount) || share.amount < 0
        )) {
            alert("Enter valid custom shares.");
            return;
        }

        const totalShares = shares.reduce(
            (sum, share) => sum + share.amount, 0
        );

        if (totalShares !== amount) {
            alert("Custom shares must add up to the total expense.");
            return;
        }
    }

    appData.expenses.push({
        id: Date.now().toString() + Math.random(),
        title,
        amount,
        paidBy,
        shares,
        date: new Date().toLocaleDateString()
    });

    appData.paidSettlements = [];

    expenseTitleInput.value = "";
    expenseAmountInput.value = "";

    saveData();
    renderAll();
}

function calculateBalances() {
    const balances = {};

    appData.members.forEach(member => {
        balances[member.id] = 0;
    });

    appData.expenses.forEach(expense => {
        balances[expense.paidBy] += expense.amount;

        expense.shares.forEach(share => {
            balances[share.memberId] -= share.amount;
        });
    });

    return balances;
}

function renderBalances() {
    const container = document.getElementById("balanceList");
    container.innerHTML = "";

    const balances = calculateBalances();

    appData.members.forEach(member => {
        const balance = balances[member.id] || 0;

        const div = document.createElement("div");
        div.className = "balance-item";

        const amount = balance / 100;

        const status = amount > 0
            ? "gets back"
            : amount < 0
                ? "owes"
                : "settled";

        const balanceText = document.createElement("span");
        balanceText.textContent =
            `${member.name}: ${status} ${formatMoney(Math.abs(amount))}`;

        balanceText.className = balance > 0
            ? "positive"
            : balance < 0
                ? "negative"
                : "";

        div.appendChild(balanceText);
        container.appendChild(div);
    });

    if (appData.members.length === 0) {
        container.innerHTML =
            '<p class="empty-message">Add members to see balances.</p>';
    }
}

function calculateSettlements() {
    const balances = calculateBalances();

    const debtors = [];
    const creditors = [];

    Object.entries(balances).forEach(([memberId, balance]) => {
        if (balance < 0) {
            debtors.push({
                memberId,
                amount: -balance
            });
        } else if (balance > 0) {
            creditors.push({
                memberId,
                amount: balance
            });
        }
    });

    const settlements = [];

    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
        const amount = Math.min(
            debtors[i].amount,
            creditors[j].amount
        );

        settlements.push({
            from: debtors[i].memberId,
            to: creditors[j].memberId,
            amount
        });

        debtors[i].amount -= amount;
        creditors[j].amount -= amount;

        if (debtors[i].amount === 0) i++;
        if (creditors[j].amount === 0) j++;
    }

    return settlements;
}

function renderSettlements() {
    const container = document.getElementById("settlementList");
    container.innerHTML = "";

    const settlements = calculateSettlements();

    if (settlements.length === 0) {
        container.innerHTML =
            '<p class="empty-message">All balances are settled!</p>';
        return;
    }

    settlements.forEach((settlement, index) => {
        const from = appData.members.find(
            member => member.id === settlement.from
        );

        const to = appData.members.find(
            member => member.id === settlement.to
        );

        if (!from || !to) return;

        const div = document.createElement("div");
        div.className = "settlement-item";

        const text = document.createElement("span");
        text.textContent =
            `${from.name} pays ${to.name} ${formatMoney(settlement.amount / 100)}`;

        const button = document.createElement("button");
        button.textContent = "Mark Paid";

        const key = `${settlement.from}-${settlement.to}-${settlement.amount}`;

        const isPaid = appData.paidSettlements.includes(key);

        if (isPaid) {
            button.textContent = "Paid";
            button.disabled = true;
        } else {
            button.addEventListener("click", () => {
                appData.paidSettlements.push(key);
                saveData();
                renderSettlements();
            });
        }

        div.append(text, button);
        container.appendChild(div);
    });
}

function deleteExpense(id) {
    if (!confirm("Are you sure you want to delete this expense?")) {
        return;
    }

    appData.expenses = appData.expenses.filter(
        expense => expense.id !== id
    );

    appData.paidSettlements = [];

    saveData();
    renderAll();
}

function renderExpenseHistory() {
    const container = document.getElementById("expenseHistory");
    container.innerHTML = "";

    appData.expenses.forEach(expense => {
        const payer = appData.members.find(
            member => member.id === expense.paidBy
        );

        const div = document.createElement("div");
        div.className = "expense-item";

        const details = document.createElement("div");

        const title = document.createElement("strong");
        title.textContent = expense.title;

        const info = document.createElement("small");
        info.textContent =
            `Paid by ${payer ? payer.name : "Unknown"} | ${expense.date}`;

        details.append(title, info);

        const amount = document.createElement("strong");
        amount.textContent = formatMoney(expense.amount / 100);

        const button = document.createElement("button");
        button.textContent = "Delete";
        button.className = "delete-btn";
        button.addEventListener("click", () => deleteExpense(expense.id));

        div.append(details, amount, button);
        container.appendChild(div);
    });

    if (appData.expenses.length === 0) {
        container.innerHTML =
            '<p class="empty-message">No expenses added yet.</p>';
    }
}

function renderSummary() {
    const total = appData.expenses.reduce(
        (sum, expense) => sum + expense.amount, 0
    );

    document.getElementById("totalExpenses").textContent =
        formatMoney(total / 100);

    document.getElementById("totalTransactions").textContent =
        appData.expenses.length;
}

function renderAll() {
    groupNameInput.value = appData.groupName;

    renderMembers();
    renderParticipants();
    renderSummary();
    renderBalances();
    renderSettlements();
    renderExpenseHistory();
}

document.getElementById("addMemberBtn")
    .addEventListener("click", addMember);

document.getElementById("addExpenseBtn")
    .addEventListener("click", addExpense);

splitTypeSelect.addEventListener("change", renderCustomShareInputs);

groupNameInput.addEventListener("change", () => {
    appData.groupName = groupNameInput.value.trim() || "My Group";
    saveData();
});

renderAll();
