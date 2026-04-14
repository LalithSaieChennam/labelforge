import random
from datetime import datetime, timezone, timedelta

from app.database import get_db

# === DEMO DATASET: Customer Support Ticket Classification ===
# 200 realistic customer support messages across 5 categories

BILLING = [
    "I was charged twice for my subscription this month. Can I get a refund for the duplicate charge?",
    "Can I get a refund for the unused portion of my annual plan? I cancelled halfway through.",
    "My invoice shows a different amount than what I agreed to during the sales call last week.",
    "Why was my card charged $49.99 when my plan is supposed to be $29.99 per month?",
    "I need to update the credit card on file before my next billing cycle on the 15th.",
    "The promo code I applied at checkout wasn't reflected on my latest invoice.",
    "Can you explain the difference between monthly and annual billing? Which saves more?",
    "I see a charge labeled 'platform fee' that wasn't mentioned when I signed up.",
    "My bank flagged your charge as suspicious. Can you send me a transaction reference number?",
    "We need a purchase order process instead of credit card payment for our enterprise account.",
    "I was promised a 20% discount by your sales rep but my invoice doesn't reflect it.",
    "Can I get an itemized receipt for the last three months? Our accounting team needs it.",
    "There's a pending charge on my account that I didn't authorize. Please investigate.",
    "I accidentally purchased two licenses. Can you refund one of them?",
    "When will the charge for the add-on module appear on my statement?",
    "Our finance team needs invoices in EUR, not USD. Can you change the billing currency?",
    "I applied for the nonprofit discount but my bill still shows the full price.",
    "The auto-renewal charged me at the new higher rate without any notice.",
    "Can I split the annual payment into quarterly installments? We have budget cycles.",
    "My team member's account was charged to my personal card by mistake. Please fix this.",
    "I need a VAT invoice for tax purposes. Our company VAT number is DE123456789.",
    "The billing portal shows I owe $0 but I received an email saying payment is overdue.",
    "Can I pause my subscription for two months instead of cancelling? Will I still be charged?",
    "We're being billed for 25 seats but only 18 are active. Can you prorate the difference?",
    "I received a collections notice but I already paid this invoice. Here's the confirmation number.",
    "Our department changed cost centers. Can you update the billing address and PO number?",
    "The free trial charged me a day early before I could decide whether to continue.",
    "Can I get a refund for downtime? Our service was out for 6 hours last Tuesday.",
    "I want to switch from monthly to annual billing. Will I get the annual discount retroactively?",
    "Your payment processor keeps declining my international card. I've tried three times.",
    "Why does my usage-based bill vary so much month to month? Can I get a predictable rate?",
    "I need to transfer my subscription to a different legal entity within our parent company.",
    "The student discount I was approved for expired but I'm still enrolled. Can you re-apply it?",
    "I was charged for a feature I never activated or used. Can I dispute this?",
    "Can you send me a proforma invoice before processing the payment? Our procurement requires it.",
    "My payment failed but I have sufficient funds. The bank says no charge was ever attempted.",
    "I need to update my billing email — invoices are going to an employee who left the company.",
    "We signed a contract for a fixed rate but the latest invoice reflects a price increase.",
    "Can I get a credit memo instead of a refund? We'd prefer to apply it to future invoices.",
    "The early termination fee seems excessive. Can we negotiate this amount?",
]

TECHNICAL = [
    "The app keeps crashing when I try to upload files larger than 10MB. I'm on iOS 17.",
    "Getting a 502 error on the checkout page. Started about an hour ago and still happening.",
    "My Bluetooth won't connect to the device anymore after the latest firmware update.",
    "The search function returns no results even though I know the items exist in my inventory.",
    "Two-factor authentication isn't sending the SMS code to my new phone number.",
    "The export to CSV feature produces a corrupted file with duplicated headers every time.",
    "The real-time collaboration feature has a 30-second delay which defeats the purpose.",
    "API responses are returning 429 Too Many Requests even though I'm well under the rate limit.",
    "The mobile app won't sync with the desktop version. Data shows up differently on each.",
    "Keyboard shortcuts stopped working after updating to Chrome 125.",
    "The webhook endpoint isn't receiving POST requests. I've verified my server is running.",
    "The drag-and-drop interface freezes in Firefox but works fine in Chrome and Safari.",
    "Images uploaded to the editor appear rotated 90 degrees. Only happens with JPEG format.",
    "The notification system sends duplicate emails for every single event. Getting flooded.",
    "Custom fields aren't showing up in the report builder even though they're properly configured.",
    "SSO login fails with a SAML assertion error. Our IT team has been troubleshooting for days.",
    "The batch import tool throws a timeout error on files with more than 5000 rows.",
    "Dark mode has display issues — some text becomes invisible against the dark background.",
    "Copy-paste from external sources strips all formatting including bold, italic, and links.",
    "The spell-check feature flags correct technical terms as errors with no way to add exceptions.",
    "The calendar integration with Google Calendar creates duplicate events for recurring meetings.",
    "PDF export cuts off content on the right side. Only affects landscape orientation layouts.",
    "The analytics dashboard takes over 45 seconds to load. It used to load in under 3 seconds.",
    "Video calls have terrible audio quality with constant echoing when more than 3 people join.",
    "The auto-save feature isn't working. I lost two hours of work after a browser crash.",
    "The permissions system isn't respecting role-based access. Read-only users can edit documents.",
    "Page loads are extremely slow on our company VPN. Without VPN it works fine.",
    "The integration with Slack stopped posting notifications after we migrated to Slack Enterprise.",
    "Getting a 'disk quota exceeded' error but I'm only using 2GB of my 10GB storage.",
    "The REST API returns different date formats depending on which endpoint I call.",
    "Scheduled reports aren't being generated at the configured time. They run hours late or not at all.",
    "The browser extension conflicts with our password manager and causes pages to reload randomly.",
    "When I resize the browser window, the layout breaks and elements overlap each other.",
    "The file versioning system shows phantom versions that don't correspond to actual changes.",
    "Email parsing is failing on messages with non-Latin characters in the subject line.",
    "The database migration script failed halfway through and now some tables have mixed schemas.",
    "Push notifications work on Android but not on iOS even though permissions are enabled.",
    "The CI/CD pipeline keeps timing out on the test step. Tests pass locally in under 2 minutes.",
    "The websocket connection drops every 5 minutes and requires a page refresh to reconnect.",
    "Print preview shows a completely different layout than what appears on screen.",
]

ACCOUNT = [
    "I need to update the email address on my account. The current one is no longer accessible.",
    "How do I enable two-factor authentication? I can't find it in the security settings.",
    "I can't reset my password — the reset link expired before I could use it.",
    "Can I merge my two accounts? I accidentally created a duplicate when I forgot my login.",
    "How do I change my username? The option seems to be grayed out in my profile settings.",
    "I'd like to close my account permanently and have all my data deleted per GDPR.",
    "My account was locked after too many failed login attempts. How long until it unlocks?",
    "Can I transfer ownership of my account to my business partner? They'll be taking over.",
    "I need to add another admin to our organization account. Where do I do that?",
    "How do I export all of my data before closing my account? Is there a download option?",
    "My profile picture won't update. I've tried multiple formats and sizes but it stays blank.",
    "I want to change the timezone on my account. All timestamps are showing the wrong time.",
    "Can I switch from a personal account to a business account without losing my data?",
    "Someone else seems to be logged into my account — I see activity I don't recognize.",
    "How do I revoke API tokens I generated months ago? I think one might be compromised.",
    "The team invitation link I sent to new hires says it's invalid when they try to use it.",
    "I need to change the organization name associated with our account after our rebranding.",
    "Can I have multiple profiles under one account for different departments?",
    "My SSO is configured but some team members still get prompted for a password occasionally.",
    "How do I set up delegated access so my assistant can manage my account?",
    "I received a notification that my account was accessed from a country I've never been to.",
    "Can I change the security questions on my account? The current ones are outdated.",
    "How do I disconnect a third-party integration from my account settings?",
    "I want to downgrade from admin to regular user. Can I remove my own admin privileges?",
    "The account verification email never arrived. I've checked spam and all folders.",
    "How do I add a backup email address in case I lose access to my primary?",
    "My session keeps timing out every 10 minutes even though I set it to 'remember me'.",
    "Can I see a log of all logins to my account over the past 30 days?",
    "I need to change the primary contact for our enterprise account from the previous IT director.",
    "How do I enable login notifications so I get an alert when someone accesses my account?",
    "I'm being asked to accept new terms of service but the page won't load.",
    "Can I share my dashboard with an external stakeholder without giving them full account access?",
    "My account was flagged for unusual activity but I was just traveling internationally.",
    "How do I set up IP whitelisting to restrict where our team can log in from?",
    "I need to remove an ex-employee from our team account immediately. They left today.",
    "Can I change the default language on my account from German back to English?",
    "How do I recover an account if I lost access to both my email and phone number?",
    "I want to set up role-based permissions so interns can only view, not edit content.",
    "My account shows as 'suspended' but I haven't violated any policies that I'm aware of.",
    "Can I link my personal and work accounts so I can switch between them easily?",
]

SHIPPING = [
    "My order has been stuck in transit for 10 days with no tracking updates.",
    "Can I change the delivery address after placing the order? I'm moving next week.",
    "The tracking number you provided isn't showing any updates on the carrier's website.",
    "My package was marked as delivered but I never received it. Nobody was home.",
    "Can I expedite my order to overnight shipping? I need it by Friday for an event.",
    "The delivery driver left my package in the rain instead of the covered porch. It's damaged.",
    "I ordered two items but only received one. The packing slip shows both should be included.",
    "How long does international shipping to Canada take? I need it within two weeks.",
    "My order shows 'processing' for 5 days. When will it actually ship?",
    "Can I schedule a specific delivery time window? I won't be home during normal hours.",
    "The package arrived but the item inside belongs to someone else. Wrong order was shipped.",
    "Do you offer free shipping on orders over $50? My cart total is $48 right now.",
    "I need a shipping label for a return. The product didn't match the description.",
    "My order was split into two shipments. When will the second part arrive?",
    "The glass item arrived completely shattered. Packaging was insufficient — just a thin bubble wrap.",
    "Can I pick up my order from your warehouse instead of waiting for delivery?",
    "I placed my order on Monday and selected 2-day shipping but it still hasn't shipped.",
    "The refrigerated items arrived warm. The cold pack was completely melted.",
    "Do you ship to PO boxes? My rural address only has a PO box option.",
    "I returned an item two weeks ago but the tracking still shows it hasn't been received by you.",
    "Can I combine two separate orders into one shipment to save on shipping costs?",
    "My order says delivered to 'front desk' but my building doesn't have a front desk.",
    "The customs declaration on my international package is incorrect. Please send a corrected form.",
    "I've been charged for shipping but the listing said free delivery. Can you credit this back?",
    "My neighbor received my package by mistake. They opened it. What are my options?",
    "Do you offer same-day delivery in the San Francisco area?",
    "The item I received is a different color than what I ordered. I need an exchange shipped.",
    "Can I redirect a package that's already in transit to a different address?",
    "My package has been at the local post office for 3 days and they say they can't find it.",
    "I received a 'delivery attempted' notice but I was home all day. No one knocked.",
    "How do I set up recurring automatic shipments for the supplies I order monthly?",
    "The signature-required delivery was left at my door without getting any signature.",
    "My package is showing as 'out for delivery' for the third consecutive day.",
    "I need to ship a fragile antique. Do you offer special packaging for delicate items?",
    "The hazmat item I ordered was rejected by the carrier. How do you ship restricted items?",
    "Can I get a refund for the shipping cost since the delivery took 12 days instead of 3?",
    "My package went through customs but is now stuck at the destination sorting facility.",
    "I need to ship to an APO/FPO military address. Do you support that?",
    "The estimated delivery date keeps changing. First it was Tuesday, then Thursday, now unknown.",
    "I requested contactless delivery but the driver insisted I sign with their device.",
]

GENERAL = [
    "What are your business hours? I'd like to call and speak with someone.",
    "Do you have a student discount or educational pricing for universities?",
    "I'd like to speak with a manager about my recent experience with your support team.",
    "Can you send me information about your enterprise plans? We're evaluating options.",
    "Where can I find your API documentation? I want to integrate with our existing tools.",
    "Are there any upcoming webinars or training sessions I can attend to learn the platform?",
    "Do you have case studies from companies in the healthcare industry I could review?",
    "What certifications does your platform have? We need SOC 2 and HIPAA compliance.",
    "Is there a community forum or Slack workspace where I can connect with other users?",
    "How often do you release product updates? Is there a public changelog or roadmap?",
    "Do you offer non-profit pricing? We're a registered 501(c)(3) organization.",
    "What's the best way to provide product feedback? I have several feature suggestions.",
    "Can you recommend a consultant who specializes in implementing your platform?",
    "What's your uptime SLA for the enterprise plan? We need at least 99.9% availability.",
    "Is there a referral program? I'd love to recommend your product to other teams.",
    "What languages does your platform support? We have a global team across 12 countries.",
    "Can I schedule a demo with your sales team for next Tuesday afternoon?",
    "Do you have a comparison guide between your plans? The pricing page is confusing.",
    "I'm writing a blog post about your product. Where can I find accurate feature specs?",
    "What's the maximum number of users supported on the professional plan?",
    "Are there any training resources or certifications available for power users?",
    "Do you have a partner program for agencies that implement your solution for clients?",
    "I saw your company mentioned in a TechCrunch article. Are you hiring for engineering roles?",
    "Can I get a free trial extension? I haven't had enough time to fully evaluate the platform.",
    "What's your data retention policy? How long do you keep deleted data before purging?",
    "Do you offer custom branding or white-label options for resellers?",
    "What happens to my data if I downgrade from enterprise to the basic plan?",
    "I need a detailed security questionnaire filled out for our vendor assessment process.",
    "Are there any upcoming conferences where your team will be presenting or exhibiting?",
    "What's the difference between your cloud and self-hosted deployment options?",
    "How do I join the beta program for new features? I want to test the new analytics module.",
    "Do you integrate with Salesforce and HubSpot? We use both and need them to sync.",
    "What's your average response time for support tickets? We have SLA requirements.",
    "Can you provide references from companies similar to ours who use your platform?",
    "I noticed your logo changed. Is there a new brand kit available for press and partners?",
    "Do you offer volume discounts for organizations with 500+ seats?",
    "I'm a developer. Where can I find the SDK documentation and code examples?",
    "What accessibility standards does your platform meet? We need WCAG 2.1 AA compliance.",
    "Can I export data in JSON format or is CSV the only option available?",
    "Do you have an affiliate program for content creators who review SaaS tools?",
]

ALL_ITEMS = [
    (text, "billing") for text in BILLING
] + [
    (text, "technical") for text in TECHNICAL
] + [
    (text, "account") for text in ACCOUNT
] + [
    (text, "shipping") for text in SHIPPING
] + [
    (text, "general") for text in GENERAL
]

LABEL_OPTIONS = ["billing", "technical", "account", "shipping", "general"]

ANNOTATORS = [
    {"annotator_id": "annotator_1", "display_name": "Sarah Chen", "accuracy": 0.94, "avg_time": 3500, "total_labels": 35},
    {"annotator_id": "annotator_2", "display_name": "Marcus Johnson", "accuracy": 0.80, "avg_time": 5200, "total_labels": 25},
    {"annotator_id": "annotator_3", "display_name": "Priya Patel", "accuracy": 0.67, "avg_time": 6800, "total_labels": 15},
    {"annotator_id": "annotator_4", "display_name": "Jake Wilson", "accuracy": 0.40, "avg_time": 900, "total_labels": 20},
]


async def seed_if_empty():
    db = get_db()
    count = await db.projects.count_documents({})
    if count > 0:
        return

    from bson import ObjectId

    random.seed(42)
    now = datetime.now(timezone.utc)
    project_id = ObjectId()

    # --- Create project ---
    project_doc = {
        "_id": project_id,
        "name": "Customer Support Ticket Classification",
        "description": "Classify customer support messages into billing, technical, account, shipping, or general categories. 200 realistic support tickets with ground truth labels, pre-labeled by AI with human review and quality scoring.",
        "label_options": LABEL_OPTIONS,
        "confidence_threshold": 0.85,
        "created_at": now - timedelta(days=3),
        "stats": {"total_items": 0, "labeled": 0, "auto_approved": 0, "pending": 0},
    }
    await db.projects.insert_one(project_doc)

    # --- Create items with mock pre-labeling ---
    items = list(ALL_ITEMS)
    random.shuffle(items)

    item_docs = []
    auto_approved_count = 0
    pending_count = 0

    for i, (text, ground_truth) in enumerate(items):
        # Determine prediction outcome
        r = random.random()
        if r < 0.70:
            # Correct prediction, high confidence → auto-approved
            confidence = round(random.uniform(0.85, 0.98), 2)
            predicted_label = ground_truth
            status = "auto_approved"
            final_label = predicted_label
            difficulty = "easy"
            auto_approved_count += 1
        elif r < 0.85:
            # Correct prediction, medium confidence → pending
            confidence = round(random.uniform(0.55, 0.84), 2)
            predicted_label = ground_truth
            status = "pending"
            final_label = None
            difficulty = "medium"
            pending_count += 1
        elif r < 0.95:
            # Incorrect prediction, medium confidence → pending
            confidence = round(random.uniform(0.50, 0.75), 2)
            wrong_options = [l for l in LABEL_OPTIONS if l != ground_truth]
            predicted_label = random.choice(wrong_options)
            status = "pending"
            final_label = None
            difficulty = "medium"
            pending_count += 1
        else:
            # Incorrect prediction, low confidence → pending, hard
            confidence = round(random.uniform(0.30, 0.50), 2)
            wrong_options = [l for l in LABEL_OPTIONS if l != ground_truth]
            predicted_label = random.choice(wrong_options)
            status = "pending"
            final_label = None
            difficulty = "hard"
            pending_count += 1

        item_docs.append({
            "project_id": project_id,
            "text": text,
            "ground_truth": ground_truth,
            "llm_prediction": {
                "label": predicted_label,
                "confidence": confidence,
                "model": "gpt-4o-mini",
                "timestamp": now - timedelta(days=2, hours=random.randint(0, 12)),
            },
            "status": status,
            "annotations": [],
            "final_label": final_label,
            "llm_judge": None,
            "difficulty": difficulty,
        })

    await db.items.insert_many(item_docs)

    # --- Get pending items for annotation simulation ---
    pending_items = [d for d in item_docs if d["status"] == "pending"]
    random.shuffle(pending_items)

    # --- Create annotators ---
    annotator_docs = []
    for a in ANNOTATORS:
        annotator_docs.append({
            "annotator_id": a["annotator_id"],
            "display_name": a["display_name"],
            "created_at": now - timedelta(days=3, hours=random.randint(0, 24)),
            "stats": {
                "total_labeled": 0,
                "accuracy_vs_ground_truth": 0.0,
                "accuracy_vs_llm_judge": 0.0,
                "avg_time_per_task_ms": 0.0,
                "agreement_score": 0.0,
                "tasks_by_difficulty": {"easy": 0, "medium": 0, "hard": 0},
            },
            "tier": "new",
        })
    await db.annotators.insert_many(annotator_docs)

    # --- Simulate annotations ---
    labeled_count = 0
    annotator_stats: dict[str, dict] = {a["annotator_id"]: {"correct": 0, "total": 0, "time_sum": 0, "by_diff": {"easy": 0, "medium": 0, "hard": 0}} for a in ANNOTATORS}

    # Distribute items to annotators — each picks from the pool independently
    # Sarah: first 35, Marcus: next 25, then Priya and Jake get overlapping items
    n = len(pending_items)
    assignments = []
    # Sarah gets items 0-34
    for i in range(min(35, n)):
        assignments.append((ANNOTATORS[0], i))
    # Marcus gets items 10-34 (overlapping Sarah on 10-34 for agreement) plus 35-49
    for i in range(10, min(50, n)):
        assignments.append((ANNOTATORS[1], i))
    # Priya gets items 20-34 (triple overlap)
    for i in range(20, min(35, n)):
        assignments.append((ANNOTATORS[2], i))
    # Jake gets items 35-54 (unique items)
    for i in range(35, min(55, n)):
        assignments.append((ANNOTATORS[3], i))

    for a_spec, item_idx in assignments:
        if item_idx >= len(pending_items):
            continue
        item = pending_items[item_idx]
        gt = item["ground_truth"]
        aid = a_spec["annotator_id"]
        accuracy = a_spec["accuracy"]
        avg_time = a_spec["avg_time"]

        # Decide if annotation is correct
        if random.random() < accuracy:
            chosen_label = gt
            annotator_stats[aid]["correct"] += 1
        else:
            wrong_options = [l for l in LABEL_OPTIONS if l != gt]
            chosen_label = random.choice(wrong_options)

        time_ms = max(500, int(random.gauss(avg_time, avg_time * 0.2)))
        annotator_stats[aid]["total"] += 1
        annotator_stats[aid]["time_sum"] += time_ms
        diff = item.get("difficulty", "medium")
        annotator_stats[aid]["by_diff"][diff] = annotator_stats[aid]["by_diff"].get(diff, 0) + 1

        annotation = {
            "annotator_id": aid,
            "label": chosen_label,
            "timestamp": now - timedelta(days=1, hours=random.randint(0, 20)),
            "time_spent_ms": time_ms,
        }

        await db.items.update_one(
            {"_id": item["_id"]},
            {
                "$push": {"annotations": annotation},
                "$set": {"status": "labeled", "final_label": chosen_label},
            },
        )

    # Count actual labeled items
    labeled_count = await db.items.count_documents({"project_id": project_id, "status": "labeled"})

    # --- Mock LLM-as-judge ---
    labeled_items = []
    async for doc in db.items.find({"project_id": project_id, "status": "labeled"}):
        labeled_items.append(doc)

    for item in labeled_items:
        final = item.get("final_label")
        gt = item.get("ground_truth")
        if not final:
            continue

        if final == gt:
            verdict = "correct"
            judge_conf = round(random.uniform(0.85, 0.95), 2)
            reasoning = "The annotation matches the ground truth label and is contextually appropriate."
        elif random.random() < 0.10:
            verdict = "ambiguous"
            judge_conf = round(random.uniform(0.50, 0.65), 2)
            reasoning = "The text could reasonably belong to multiple categories. The chosen label is defensible."
        else:
            verdict = "incorrect"
            judge_conf = round(random.uniform(0.75, 0.90), 2)
            reasoning = f"The text is more clearly about {gt} than {final}."

        await db.items.update_one(
            {"_id": item["_id"]},
            {"$set": {"llm_judge": {
                "label": verdict,
                "confidence": judge_conf,
                "reasoning": reasoning,
                "timestamp": now - timedelta(hours=random.randint(1, 12)),
            }}},
        )

    # --- Update annotator stats ---
    for a_spec in ANNOTATORS:
        aid = a_spec["annotator_id"]
        s = annotator_stats[aid]
        total = s["total"]
        if total == 0:
            continue

        acc_gt = round(s["correct"] / total, 4) if total > 0 else 0
        avg_t = round(s["time_sum"] / total) if total > 0 else 0

        # Judge accuracy
        judge_correct_count = 0
        judge_total = 0
        async for item in db.items.find({"project_id": project_id, "status": "labeled", "annotations.annotator_id": aid, "llm_judge": {"$ne": None}}):
            for ann in item.get("annotations", []):
                if ann["annotator_id"] == aid:
                    judge_total += 1
                    jv = item["llm_judge"]["label"]
                    if jv == "correct":
                        judge_correct_count += 1
                    elif jv == "ambiguous":
                        judge_correct_count += 0.5
                    break
        acc_judge = round(judge_correct_count / judge_total, 4) if judge_total > 0 else 0

        # Determine tier
        combined = acc_gt * 0.6 + acc_judge * 0.4 if acc_judge > 0 else acc_gt
        tier = "new"
        if total >= 50 and combined > 0.85:
            tier = "expert"
        elif total >= 20 and combined > 0.75:
            tier = "standard"

        await db.annotators.update_one(
            {"annotator_id": aid},
            {"$set": {
                "stats.total_labeled": total,
                "stats.accuracy_vs_ground_truth": acc_gt,
                "stats.accuracy_vs_llm_judge": acc_judge,
                "stats.avg_time_per_task_ms": avg_t,
                "stats.tasks_by_difficulty": s["by_diff"],
                "tier": tier,
            }},
        )

    # --- Update project stats ---
    pending_remaining = await db.items.count_documents({"project_id": project_id, "status": "pending"})
    await db.projects.update_one(
        {"_id": project_id},
        {"$set": {
            "stats.total_items": len(items),
            "stats.auto_approved": auto_approved_count,
            "stats.labeled": labeled_count,
            "stats.pending": pending_remaining,
        }},
    )

    print(f"Seeded: {len(items)} items, {auto_approved_count} auto-approved, {labeled_count} labeled, {pending_remaining} pending, 4 annotators")
