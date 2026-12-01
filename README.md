# JobDesk for Windows

Extract the entire ZIP into a writable folder. Install Node.js 22.15 or newer and Microsoft Edge or Google Chrome. Double-click **Start-JobDesk.cmd**. The dashboard opens at http://127.0.0.1:47831. Keep the command window running. Closing the browser tab is fine.

## First search

For cross-employer discovery, obtain a SerpApi key at https://serpapi.com and set a Windows user environment variable named SERPAPI_KEY. Open a new launcher window. In Profile & rules choose your target roles, city or region and portals. Search now runs the same discovery used by the scheduled worker. The dashboard shows whether the key is present. Provider authentication and quota errors appear in Activity.

Google Jobs supplies descriptions and available application destinations. JobDesk also searches Google for individual postings on LinkedIn, Naukri, Indeed, foundit, Shine, Cutshort and Glassdoor India. You can deselect any portal. The default India region is editable. These are index-based searches and coverage varies by region and portal. Each run requests the first results page per role on Google Jobs and one page per selected portal (10 requests with the defaults). Check your provider quota before enabling the schedule.

A full listing can enter résumé matching. A supported Lever destination can enter automatic submission. Other full listings offer the prepared PDF and a portal link. Search snippets appear as **Portal listing** and link to the complete posting. Neither preview links nor portal handoffs count as submitted applications.

The starter boards are Neuron7, CSC Generation and Acceldata. Open Applications and select **Search now** to find matching titles. Searches work without a résumé or a model. Edit the board list and titles in Profile & rules.

## Set up unattended applications

1. Paste your name, email and verified résumé. Put individual achievements on separate lines and keep employers, dates and education in the text.
2. Enter your acceptable locations, remote arrangements, sponsorship needs, salary policy and any exclusions. Say explicitly whether an undisclosed salary is acceptable.
3. Choose a model. For local processing, install Ollama, run a suitable chat model, and enter its exact installed name. The app calls Ollama on port 11434. For OpenAI, set the OPENAI_API_KEY environment variable before launching JobDesk and enter a chat completions model that supports JSON output. This option sends profile and vacancy text to the API and uses your API billing account.
4. Add your approved screening answers. The app matches the displayed question text, ignoring capitalization, spacing and asterisks. A missing answer to a required question places the job in the exceptions queue. Edit answers and run another search to reconsider unsubmitted openings.
5. Save with automatic submissions paused and use **Search now** to inspect matching decisions and tailored PDFs. To start unattended submissions, select **Enable scheduled searches and automatic submissions** and save. The currently eligible weekday slot may start within 30 seconds.

Each PDF features the opening's title and relevant lines selected from your verified résumé, followed by the full résumé. The model assesses mandatory qualifications and selects lines. It can misjudge a requirement. The app records the exact PDF, form answers it filled, job description and detected confirmation.

## Schedule and application history

Runs are scheduled for 9 AM and 5 PM India time on weekdays. If the laptop wakes late, the latest applicable slot for that weekday runs once. Keep the laptop awake with the worker running for on-time searches. Restart the launcher after a reboot. **Pause submissions** stops new sends, including during a search. A submission already in flight can finish.

Five attempts per IST calendar day, including manual searches. An attempt is saved to disk before clicking Submit. A missing confirmation appears as **Verify submission**, or **Awaiting confirmation** if the worker stopped mid-send. Check with the employer. These records are never automatically retried. Other exceptions are reconsidered on future searches.

This version reads configured public Lever employer boards and handles standard hosted forms. It supports contact fields, text answers, exact dropdown choices and a résumé upload. Unsupported controls, unfamiliar required questions, redirects and detected challenges may require manual handling. Use the Employer application link in the job record. If applying manually, pause the worker and exclude that opening in your application rules before resuming.

Settings, job records and generated PDFs are stored in jobdesk-data beside the app. Keep that folder private. Leave it in place between launches so the worker retains its submission history.

## Verification

Run `node verify-core.mjs` for the isolated matching and scheduling tests. Run `node verify.mjs` for a local Edge/Chrome test that renders a PDF, detects a missing required answer, attaches the file and submits a local test form. The tests use temporary data and send no applications to employers.

