export const threeDBooks = [
  {
    id: 'world-computer-science',
    title: 'The World of Computer Science',
    author: 'Mira Sen',
    subject: 'Computer science',
    coverColor: '#14523b',
    coverAccent: '#e5c777',
    coverArt: 'cpu',
    backCover: 'A clear tour from bits and processors to the networks and responsible systems that shape everyday life.',
    pages: [
      {
        title: 'A science of information',
        paragraphs: [
          'Computer science studies how information can be represented, transformed, stored, and communicated. It is not limited to writing code: it also asks which problems can be solved, how efficiently they can be solved, and what trade-offs a solution makes.',
          'A computer follows precise instructions using physical circuits. The same foundations explain a phone app, a weather model, a library catalogue, and the small controller inside a traffic signal.'
        ],
        example: 'A library search begins with a question, compares it with stored book records, and returns a ranked set of useful results.'
      },
      {
        title: 'Algorithms: plans that can run',
        paragraphs: [
          'An algorithm is a finite, unambiguous method for completing a task. It accepts inputs, performs ordered steps, and produces an output. A good algorithm also handles unusual inputs instead of relying on luck.',
          'Before choosing code, describe the steps in ordinary language or a diagram. Then check that every step makes progress and that the method eventually stops.'
        ],
        diagram: { label: 'A simple problem-solving cycle', items: ['Input', 'Steps', 'Output', 'Check'] },
        example: 'To find the largest score, start with the first score, compare each later score with the current largest, and keep the greater value.'
      },
      {
        title: 'Bits and representations',
        paragraphs: [
          'Digital circuits distinguish two stable states, commonly written as 0 and 1. A bit is one such choice; groups of bits encode numbers, text, images, sound, and instructions according to agreed conventions.',
          'Representation is a design decision. The same eight bits may mean an unsigned number, a character, or part of a colour, depending on the format used by the program.'
        ],
        example: 'The binary pattern 00000101 represents the number five in ordinary base-two notation: four plus one.'
      },
      {
        title: 'Inside a computer',
        paragraphs: [
          'A processor executes instructions, working with small, fast registers. Main memory holds the data and code currently in use, while long-term storage keeps files after power is removed.',
          'Input and output devices connect the machine to people and the physical world. A system bus and carefully designed interfaces let these parts exchange data without every component needing to know every other component.'
        ],
        diagram: { label: 'The basic computer model', items: ['Input', 'Processor', 'Memory', 'Output'] },
        example: 'When editing a photo, the file is read from storage into memory, processed by the CPU, and shown on the display.'
      },
      {
        title: 'Operating systems coordinate work',
        paragraphs: [
          'An operating system manages shared resources such as processor time, memory, files, and devices. It gives applications a consistent set of services while keeping many hardware details out of everyday program code.',
          'Modern systems switch among tasks so quickly that several applications appear to run at once. Protection boundaries help prevent one program from accidentally changing another program’s private memory.'
        ],
        example: 'A print service can queue several documents and send them to one printer in order, even while the user continues editing.'
      },
      {
        title: 'Programming as abstraction',
        paragraphs: [
          'Programming languages let people describe computations at different levels. A function can hide a sequence of steps behind a name; a data type can make the valid operations on a value explicit.',
          'Abstraction reduces repeated detail, but it does not remove the need to understand behavior. Clear names, small functions, and explicit assumptions make a program easier to inspect and change.'
        ],
        example: 'A function named calculateFine can accept days overdue and return a carefully defined amount without exposing every screen that calls it to the formula.'
      },
      {
        title: 'Networks connect independent machines',
        paragraphs: [
          'A network carries messages between devices using agreed protocols. A message is divided into manageable packets, each labeled so that network equipment can forward it toward its destination.',
          'Networks are layered: one layer can focus on local delivery while another handles end-to-end communication. This separation makes it possible to connect different devices and technologies.'
        ],
        diagram: { label: 'A message crossing a network', items: ['Your device', 'Router', 'Network', 'Service'] },
        example: 'Opening a web page involves a request traveling to a server and a response traveling back with the page resources.'
      },
      {
        title: 'Data needs structure',
        paragraphs: [
          'Programs often need to keep information beyond a single calculation. Files and databases give data a durable structure so it can be found, updated, and shared later.',
          'Good structure captures meaning: a date should behave like a date, an identifier should identify one record, and related facts should have an explicit relationship.'
        ],
        example: 'A book record can keep its title, author, publication year, and unique catalogue identifier as separate fields.'
      },
      {
        title: 'Security is part of design',
        paragraphs: [
          'Security protects information and services against mistakes and misuse. Confidentiality limits who can see data, integrity protects it from unauthorized change, and availability keeps a service usable when needed.',
          'Practical safeguards include using well-tested cryptography, limiting permissions, validating input, and keeping software updated. Security works best when it is built into the design rather than added after a problem.'
        ],
        example: 'A library account should let a student view their own borrowing history without exposing another student’s records.'
      },
      {
        title: 'A connected discipline',
        paragraphs: [
          'Computer science combines mathematics, engineering, design, and careful experimentation. A solution must be correct, but it should also be understandable, maintainable, and suitable for the people who use it.',
          'As systems become more capable, their makers must consider accessibility, privacy, energy use, and social effects. Technical choices influence how people learn, work, and participate.'
        ],
        example: 'A useful campus service is measured not only by its speed, but also by whether students can access it reliably and safely.'
      }
    ]
  },
  {
    id: 'introduction-artificial-intelligence',
    title: 'Introduction to Artificial Intelligence',
    author: 'Daniel Reyes',
    subject: 'Artificial intelligence',
    coverColor: '#214b83',
    coverAccent: '#7de0d1',
    coverArt: 'sparkles',
    backCover: 'Explore how intelligent systems perceive, reason, learn, and make decisions—and how people can evaluate them responsibly.',
    pages: [
      {
        title: 'What makes a system intelligent?',
        paragraphs: [
          'Artificial intelligence is a broad field concerned with machines performing tasks that normally require perception, reasoning, language, or learning. There is no single technique that makes every system intelligent.',
          'An AI system has a goal, receives information, and selects actions or predictions. Its behavior depends on its design, its data, and the environment in which people use it.'
        ],
        example: 'A campus help assistant may classify a question, retrieve an approved answer, and ask a person for help when confidence is low.'
      },
      {
        title: 'Agents observe and act',
        paragraphs: [
          'An agent senses its environment, chooses an action, and observes what happens next. A simple agent can follow fixed rules; a more adaptive agent can update its choices using experience.',
          'The environment matters. A route planner must account for distance and closures, while a game-playing agent can test possible moves inside a clearly defined set of rules.'
        ],
        diagram: { label: 'An agent’s feedback loop', items: ['Observe', 'Choose', 'Act', 'Learn'] },
        example: 'A thermostat measures room temperature and switches heating on or off to keep the room near a chosen target.'
      },
      {
        title: 'Representing knowledge',
        paragraphs: [
          'A system can store facts as rules, graphs, tables, or numerical vectors. The representation determines which questions are easy to answer and which details may be lost.',
          'Explicit knowledge is useful when rules must be inspected. Statistical representations can capture complicated patterns, but their behavior may be harder to explain in individual cases.'
        ],
        example: 'A rule might say that a book is overdue when its return date is earlier than today and no return has been recorded.'
      },
      {
        title: 'Search and planning',
        paragraphs: [
          'Search explores possible states to find a path from a starting point to a goal. A search strategy decides which possibility to examine next; a heuristic estimates which choices are promising.',
          'Planning adds actions and their effects. A good plan respects constraints such as time, available resources, and actions that cannot safely be reversed.'
        ],
        diagram: { label: 'Planning from a goal backward', items: ['Goal', 'Required step', 'Available action', 'Start'] },
        example: 'A study planner can reserve preparation time before an exam while avoiding a student’s existing class schedule.'
      },
      {
        title: 'Learning from examples',
        paragraphs: [
          'Machine learning is one area of AI. Instead of writing every decision as a rule, a developer gives a learning method examples and an objective; the method adjusts a model to perform a task.',
          'Training examples are evidence, not truth. If they are incomplete or biased, a model can learn patterns that do not represent the people or situations it will encounter later.'
        ],
        example: 'A model can learn to sort book descriptions into subjects from examples labeled by librarians, then be checked on descriptions it did not train on.'
      },
      {
        title: 'Neural networks and layers',
        paragraphs: [
          'A neural network combines many simple numerical operations into layers. During training, an optimization method adjusts weights so that the network’s outputs better match the examples and objective.',
          'More layers can represent complex relationships, but they also need suitable data, computation, and evaluation. A large network is not automatically a reliable or useful one.'
        ],
        diagram: { label: 'A simplified neural network', items: ['Input', 'Hidden layer', 'Hidden layer', 'Output'] },
        example: 'For handwritten digits, input values can describe image pixels and the output can assign a score to each possible digit.'
      },
      {
        title: 'Language systems predict patterns',
        paragraphs: [
          'Language models learn statistical relationships in text and can generate a likely continuation, summarize material, or transform a prompt into a response. Fluent wording does not guarantee factual correctness.',
          'A useful workflow grounds answers in trusted sources, checks important claims, and limits the system to an appropriate role. Sensitive decisions should remain reviewable by qualified people.'
        ],
        example: 'A study assistant can draft a short explanation from a course reading while showing the reading passage used as evidence.'
      },
      {
        title: 'Measure the right outcome',
        paragraphs: [
          'Evaluation compares a system’s behavior with a defined goal. Accuracy alone may hide important failures: a medical classifier, for example, has different costs for missed cases and unnecessary alerts.',
          'Test data should represent the conditions of use and remain separate from training data. People should also inspect errors by subgroup, scenario, and level of uncertainty.'
        ],
        example: 'For a book recommender, useful measures can include whether suggestions match readers’ interests and whether the catalogue remains diverse.'
      },
      {
        title: 'Safety, fairness, and privacy',
        paragraphs: [
          'Responsible AI considers who benefits, who may be harmed, and how people can challenge an automated result. Privacy requires careful limits on what data is collected, retained, and shared.',
          'Human oversight should be meaningful: a reviewer needs context, authority to change an outcome, and a clear way to report recurring problems.'
        ],
        example: 'An automated flag should explain the evidence behind it and allow a staff member to correct a mistaken match.'
      },
      {
        title: 'Build with a human purpose',
        paragraphs: [
          'AI is most useful when it addresses a well-understood need and complements human expertise. Before building a model, compare it with a simpler rule, a search tool, or a change to the process itself.',
          'A reliable project defines its limits, tests real-world performance, monitors changes, and plans what to do when the system fails. Clear communication helps users make informed choices.'
        ],
        example: 'A library can pilot an optional recommendation tool, ask students for feedback, and keep ordinary catalogue search available.'
      }
    ]
  },
  {
    id: 'programming-javascript',
    title: 'Programming with JavaScript',
    author: 'Asha Raman',
    subject: 'Programming',
    coverColor: '#88620e',
    coverAccent: '#ffe69a',
    coverArt: 'braces',
    backCover: 'A practical introduction to values, functions, browser events, asynchronous work, and readable JavaScript programs.',
    pages: [
      {
        title: 'JavaScript in the browser',
        paragraphs: [
          'JavaScript is a programming language used in browsers and server runtimes. In a web page, it can respond to user actions, update displayed information, and communicate with a server.',
          'A browser runs scripts inside a page environment with its own APIs. The language is only one part of a web application: HTML describes structure and CSS controls presentation.'
        ],
        example: 'A search form can read a typed title, request matching catalogue entries, and display the results without changing the address of the page.'
      },
      {
        title: 'Values and variables',
        paragraphs: [
          'Programs work with values such as strings, numbers, booleans, arrays, objects, and null. A variable gives a value a name; choose a name that tells readers why the value matters.',
          'Use const when a binding should not be reassigned and let when it must change. A constant object can still have mutable properties, so avoid unexpected mutation when sharing data.'
        ],
        example: 'const pageCount = 10; records the number of pages, while let currentPage = 1; can be updated during navigation.'
      },
      {
        title: 'Decisions and iteration',
        paragraphs: [
          'Conditional statements choose a path based on a boolean condition. Loops repeat work over a collection or until a condition changes; each loop should make its stopping rule clear.',
          'Truthiness can make concise code, but explicit comparisons are often easier to understand when zero, an empty string, or a missing value has special meaning.'
        ],
        example: 'A reader can disable Previous when currentPage is less than or equal to one, preventing an invalid page number.'
      },
      {
        title: 'Functions name useful work',
        paragraphs: [
          'A function packages behavior behind a reusable name. Parameters provide inputs, and a return value communicates the result; small functions make it easier to test one decision at a time.',
          'Prefer predictable functions that do not unexpectedly change global state. When an operation has side effects, make those effects clear at the call site.'
        ],
        example: 'clampPage(requested, total) can return a page between one and total, regardless of the requested value.'
      },
      {
        title: 'Arrays and objects',
        paragraphs: [
          'An array stores an ordered collection. Methods such as map, filter, and find describe common transformations without requiring manual index management.',
          'An object groups named properties that describe one thing. Destructuring can make frequently used properties clearer, while optional chaining can safely handle a missing nested value.'
        ],
        example: 'books.filter(book => book.available) creates a list containing only books marked as available.'
      },
      {
        title: 'The document and its elements',
        paragraphs: [
          'The Document Object Model represents a page as a tree of elements. Browser code can find an element, read its value, and update it, but direct DOM changes should be coordinated with the UI framework in use.',
          'React describes the interface from application state. When state changes, React updates the relevant rendered elements, helping the view stay consistent with the data.'
        ],
        diagram: { label: 'A small interface update', items: ['State changes', 'React renders', 'Browser updates'] },
        example: 'Changing a selected book identifier can update the reader title and page content together.'
      },
      {
        title: 'Events and user intent',
        paragraphs: [
          'Events report actions such as clicks, keyboard input, or form submission. An event handler should respond to the user’s intent and preserve accessible keyboard behavior.',
          'Forms need validation, clear labels, and useful error messages. Prevent the browser’s default submission only when the application will handle the action itself.'
        ],
        example: 'A Next button calls a page-change handler, while a disabled button and visible page count explain the reader’s current state.'
      },
      {
        title: 'Asynchronous JavaScript',
        paragraphs: [
          'Network requests and file operations take time. Promises represent work that may finish later; async and await let code express that sequence in a readable way.',
          'Handle both success and failure. A loading indicator, cancellation check, and retry action can prevent a slow request from leaving the interface in a confusing state.'
        ],
        diagram: { label: 'A resilient request cycle', items: ['Loading', 'Request', 'Success or error', 'Recover'] },
        example: 'try { const response = await fetch(url); } catch { showRetryMessage(); } separates a failed connection from a successful result.'
      },
      {
        title: 'Errors and debugging',
        paragraphs: [
          'An error message is useful when it helps identify a cause and a next step. Validate assumptions near system boundaries, such as user input, network responses, and stored files.',
          'Browser developer tools can pause at a breakpoint, inspect variables, and show network failures. Reproduce the smallest failing case before changing code.'
        ],
        example: 'If a page is blank, inspect the console for the first exception rather than hiding it with a broad empty fallback.'
      },
      {
        title: 'Modules and maintainable code',
        paragraphs: [
          'Modules split a program into files with explicit imports and exports. A module should have a focused responsibility and a small interface that other parts can rely on.',
          'Formatting, meaningful tests, and clear boundaries reduce the cost of future changes. Keep user-facing behavior separate from data access so each part can be understood and verified.'
        ],
        example: 'A book data module can supply sample pages while a reader component handles navigation and display.'
      }
    ]
  },
  {
    id: 'fundamentals-database-systems',
    title: 'Fundamentals of Database Systems',
    author: 'Leena Kapoor',
    subject: 'Databases',
    coverColor: '#752f3d',
    coverAccent: '#f0b5a3',
    coverArt: 'database',
    backCover: 'Learn how database models, keys, queries, transactions, and careful design turn records into dependable information.',
    pages: [
      {
        title: 'Why databases matter',
        paragraphs: [
          'A database is an organized collection of data managed so people and programs can retrieve and update it reliably. A database management system provides rules for access, consistency, and recovery.',
          'Without deliberate structure, the same fact may be copied into several places and become inconsistent. A database helps define where each fact belongs and how related facts connect.'
        ],
        example: 'A library can store each book once and connect it to separate borrowing records rather than copying the title into every transaction.'
      },
      {
        title: 'The relational model',
        paragraphs: [
          'A relational database represents information in tables. Each row describes one entity or relationship, and each column has a defined meaning and type.',
          'A primary key uniquely identifies a row. A foreign key refers to a key in another table, making a relationship explicit and allowing the database to enforce valid references.'
        ],
        diagram: { label: 'Books connected to borrowing records', items: ['Books.id', 'Borrowings.book_id', 'Borrowings.member_id', 'Members.id'] },
        example: 'The value in Borrowings.book_id can refer to Books.id, so a borrowing record points to a real catalogue entry.'
      },
      {
        title: 'Designing a useful schema',
        paragraphs: [
          'A schema defines tables, columns, constraints, and relationships. Choose names and data types that express what values mean, and add constraints for facts that must always be true.',
          'A well-designed schema reduces accidental duplication while leaving room for real-world change. Write down assumptions before choosing table boundaries.'
        ],
        example: 'An ISBN may be optional for a rare manuscript, but a book’s internal catalogue identifier can remain required and unique.'
      },
      {
        title: 'Normalization and clear facts',
        paragraphs: [
          'Normalization is a set of design principles for reducing redundant data and update anomalies. A fact should generally be stored in one appropriate place and referenced when other records need it.',
          'Normalization is not an end in itself: the design must still serve real queries and operational needs. Any deliberate duplication should have a clear reason and a plan for keeping values synchronized.'
        ],
        example: 'Store a member’s name in the Members table, then use the member identifier in each borrowing record.'
      },
      {
        title: 'Querying with SQL',
        paragraphs: [
          'SQL expresses operations on relational data. A SELECT statement names the columns and tables needed; WHERE filters rows, ORDER BY sorts them, and GROUP BY summarizes them.',
          'Queries should ask only for the information required. Parameterized queries keep user-provided values separate from SQL syntax and help protect against injection.'
        ],
        example: 'SELECT title FROM books WHERE category = ? ORDER BY title; asks for titles in one category with a bound category value.'
      },
      {
        title: 'Transactions protect a unit of work',
        paragraphs: [
          'A transaction groups related database operations so they succeed or fail together. The ACID properties describe atomicity, consistency, isolation, and durability.',
          'Transactions matter when one action changes multiple records. If a later step fails, rollback can prevent the database from being left in a partly updated state.'
        ],
        diagram: { label: 'A transaction has one outcome', items: ['Begin', 'Update records', 'Commit', 'Or roll back'] },
        example: 'Recording a book loan can create the borrowing row and reduce available inventory as one coordinated operation.'
      },
      {
        title: 'Indexes and query speed',
        paragraphs: [
          'An index helps a database find rows without scanning every record. It can speed up common lookups and joins, but each index also takes storage and adds work to inserts and updates.',
          'Use query plans and realistic data to decide where indexes help. An index is most effective when it matches the filters and sort order used by important queries.'
        ],
        example: 'An index on a frequently searched ISBN can make an exact catalogue lookup much faster.'
      },
      {
        title: 'Joining related information',
        paragraphs: [
          'A join combines rows from related tables using a matching condition, often a primary key and foreign key. Joins let an application keep facts normalized while still presenting a useful combined view.',
          'Check that the join condition is correct and consider whether missing related rows should remain in the result. A mistaken join can duplicate rows or hide useful data.'
        ],
        example: 'Joining borrowings to members can show a loan with the member’s display name without storing that name repeatedly.'
      },
      {
        title: 'Protecting and recovering data',
        paragraphs: [
          'Database security uses authentication, authorization, careful query construction, and limited privileges. Applications should request only the access they need and avoid exposing private records in logs or error responses.',
          'Backups and recovery plans protect against hardware failure, mistakes, and malicious changes. A backup is trustworthy only after teams have tested restoring it.'
        ],
        example: 'A read-only reporting account can view circulation totals without permission to change member accounts.'
      },
      {
        title: 'From records to reliable service',
        paragraphs: [
          'Database design is part of a larger service that includes application code, backups, monitoring, and people who maintain the data. A technically valid schema still needs clear rules for correcting inaccurate records.',
          'Plan migrations so they are repeatable, observable, and safe for existing information. Test a change against representative data and keep a recovery strategy.'
        ],
        example: 'Adding a new book format can use a staged migration that preserves old catalogue rows while the application begins reading the new field.'
      }
    ]
  },
  {
    id: 'computer-networking-essentials',
    title: 'Computer Networking Essentials',
    author: 'Omar Haddad',
    subject: 'Networking',
    coverColor: '#176d78',
    coverAccent: '#f4c27a',
    coverArt: 'network',
    backCover: 'Follow a message from a device across local links, routers, name services, and secure web connections.',
    pages: [
      {
        title: 'A network is a path for messages',
        paragraphs: [
          'A computer network connects devices so they can exchange data and share services. Links carry signals; network protocols define how devices format messages and react to them.',
          'A connection may use copper cable, optical fibre, or radio. These physical choices affect speed and reach, while higher-level protocols help applications communicate across different equipment.'
        ],
        example: 'A student’s laptop can request a digital book from a library server through campus Wi-Fi and several routed networks.'
      },
      {
        title: 'Layers divide responsibility',
        paragraphs: [
          'Networking is organized into layers so each part can solve a manageable problem. A link layer moves data on a local medium; an internet layer routes packets; transport and application layers support end-to-end services.',
          'Layering allows one technology to change without redesigning every application. It also gives engineers a useful way to locate where a communication problem occurs.'
        ],
        diagram: { label: 'A simplified network stack', items: ['Application', 'Transport', 'Internet', 'Local link'] },
        example: 'A web browser can use the same HTTP request whether its device connects by Wi-Fi or wired Ethernet.'
      },
      {
        title: 'Local addresses and Ethernet',
        paragraphs: [
          'On a local network, devices need a way to deliver frames to the correct nearby interface. Ethernet and Wi-Fi use link-layer addresses for delivery within their local segment.',
          'Switches learn which devices are reachable through each port and forward frames accordingly. They reduce unnecessary traffic compared with sending every frame to every device.'
        ],
        example: 'A campus switch can forward a laptop’s frame to the port connected to the library server.'
      },
      {
        title: 'IP addresses and routing',
        paragraphs: [
          'Internet Protocol addresses identify endpoints for packet delivery across networks. Routers examine destination information and forward packets toward the next network on a route.',
          'A route may change when a link fails or network policy changes. Devices use local configuration to learn addresses, gateways, and other settings needed to communicate.'
        ],
        diagram: { label: 'A packet crosses network boundaries', items: ['Device', 'Campus router', 'Provider', 'Destination'] },
        example: 'A request from a campus laptop can pass through several routers before it reaches a remote digital-library service.'
      },
      {
        title: 'TCP and UDP serve different needs',
        paragraphs: [
          'Transmission Control Protocol provides an ordered, reliable byte stream between applications. It detects missing data and retransmits it, which is useful when completeness matters.',
          'User Datagram Protocol sends independent datagrams with less built-in coordination. Applications can choose it when low delay or their own delivery strategy is more important than automatic retransmission.'
        ],
        example: 'A file download usually needs every byte in order; a live voice conversation may prefer a fresh audio packet over a late retransmission.'
      },
      {
        title: 'Names, DNS, and discovery',
        paragraphs: [
          'People use names that are easier to remember than numeric network addresses. The Domain Name System maps names to records that clients can use to locate services.',
          'DNS is distributed and cached. A change may take time to appear everywhere because resolvers can retain earlier answers for a defined period.'
        ],
        diagram: { label: 'Finding a named service', items: ['Browser asks', 'Resolver checks', 'DNS returns address'] },
        example: 'Typing a library website name lets a resolver find the address before the browser connects to its server.'
      },
      {
        title: 'HTTP and secure web traffic',
        paragraphs: [
          'HTTP defines requests and responses for web resources. A request includes a method and target; a response includes a status and may contain a page, data, or an explanation of an error.',
          'HTTPS protects HTTP with Transport Layer Security. Encryption helps prevent observers from reading traffic, while certificate checks help the client confirm which server it reached.'
        ],
        example: 'A browser requests a book record with HTTPS so the response is encrypted while traveling across shared networks.'
      },
      {
        title: 'Wireless networks share the air',
        paragraphs: [
          'Wi-Fi uses radio channels shared by nearby devices. Devices coordinate when to transmit and may retry when interference prevents a frame from arriving correctly.',
          'Signal strength, obstacles, distance, and congestion all affect performance. A strong signal does not guarantee a fast internet connection if the network beyond the access point is overloaded.'
        ],
        example: 'Moving closer to an access point can improve a weak wireless signal, while a busy channel may still limit throughput.'
      },
      {
        title: 'Observe and troubleshoot',
        paragraphs: [
          'Troubleshooting starts with a specific symptom and a sequence of checks. Confirm local connectivity, name resolution, routing, and the application response rather than changing several settings at once.',
          'Tools such as ping, traceroute, and browser network panels provide clues, not complete explanations. Record what each test proves and compare results from a known-working device.'
        ],
        example: 'If a site works by numeric address but not by name, investigate DNS before replacing the Wi-Fi adapter.'
      },
      {
        title: 'Build safer networks',
        paragraphs: [
          'Network security combines encryption, access controls, updates, segmentation, and monitoring. Devices should expose only the services needed for their role.',
          'Good design anticipates failure and misuse. Keep administrative interfaces restricted, use strong authentication, and make a plan for isolating a compromised device without disrupting every user.'
        ],
        example: 'A guest wireless network can provide internet access while staying separated from private library administration systems.'
      }
    ]
  },
  {
    id: 'machine-learning-beginners',
    title: 'Machine Learning for Beginners',
    author: 'Priya Nair',
    subject: 'Machine learning',
    coverColor: '#563b82',
    coverAccent: '#f0a9cf',
    coverArt: 'brain',
    backCover: 'A grounded first look at data, models, evaluation, common mistakes, and responsible machine-learning practice.',
    pages: [
      {
        title: 'Learning patterns from data',
        paragraphs: [
          'Machine learning builds models that use examples to make predictions or choose actions. A training method adjusts model parameters to reduce a defined error on the examples it receives.',
          'The model does not understand a task in the human sense. It captures patterns in its data and objective, so the quality of both strongly influences its behavior.'
        ],
        example: 'A model can estimate how long a book loan might last from historical loan patterns, but it should not replace a clear return policy.'
      },
      {
        title: 'Choose a learning problem',
        paragraphs: [
          'Supervised learning uses examples paired with known answers. Unsupervised learning looks for structure without supplied labels, while reinforcement learning studies choices and feedback over time.',
          'Start by describing the decision and the intended user. A well-defined target makes it easier to collect relevant examples and decide whether a model is appropriate.'
        ],
        diagram: { label: 'Common learning setups', items: ['Labeled examples', 'Unlabeled data', 'Actions and feedback'] },
        example: 'Predicting a book subject from its description is supervised when librarians provide correct subject labels.'
      },
      {
        title: 'Collect and inspect data',
        paragraphs: [
          'Data should represent the situations where a model will be used. Inspect missing values, unusual records, label quality, and how examples were collected before training.',
          'Data collection has ethical and legal responsibilities. Use only information that is appropriate for the task, protect personal details, and document important limitations.'
        ],
        example: 'If historical recommendations were shown only to one student group, the data may not represent the whole campus.'
      },
      {
        title: 'Separate training and evaluation',
        paragraphs: [
          'A model should be evaluated on examples it did not use to learn. A training set fits the model, a validation set can guide choices, and a held-out test set estimates performance at the end.',
          'Data leakage occurs when information from the evaluation target or future leaks into training. It can make results look excellent while real-world predictions fail.'
        ],
        diagram: { label: 'Keep evaluation data separate', items: ['Training', 'Validation', 'Final test'] },
        example: 'When predicting future borrowing, do not randomly mix later transactions into training if that gives the model future information.'
      },
      {
        title: 'Create a simple baseline',
        paragraphs: [
          'A baseline is a simple method used as a point of comparison. It may predict the most common label, use a small rule, or repeat the previous value.',
          'If a complex model cannot improve on a baseline in a meaningful way, the extra cost and complexity may not be justified. Baselines also help reveal mistakes in the evaluation setup.'
        ],
        example: 'Before building a recommendation model, compare it with a rule that suggests books from the reader’s selected subject.'
      },
      {
        title: 'Features describe examples',
        paragraphs: [
          'Features are the inputs a model uses to make a prediction. They can come from measurements, categories, or carefully derived values; each should be available at the time the prediction is made.',
          'Feature choices shape what a model can learn. Remove identifiers that accidentally reveal the answer, and check whether a feature is a proxy for a sensitive attribute.'
        ],
        example: 'For a book-subject classifier, useful features may include terms in the description, while a student’s name should not be included.'
      },
      {
        title: 'Training adjusts a model',
        paragraphs: [
          'Training repeatedly compares model predictions with expected answers and adjusts parameters to reduce a loss function. Different model families make different assumptions about the relationships in the data.',
          'A training curve can show whether a model is still learning or has begun to fit noise. Keep a record of the data version, settings, and evaluation method for reproducibility.'
        ],
        diagram: { label: 'A model-training loop', items: ['Predict', 'Measure loss', 'Adjust', 'Repeat'] },
        example: 'A linear model can learn how several numeric features combine to estimate reading time.'
      },
      {
        title: 'Metrics explain performance',
        paragraphs: [
          'A metric summarizes performance, but the chosen metric should match the task. Accuracy is intuitive for balanced classes, while precision and recall reveal different kinds of classification error.',
          'Inspect a confusion matrix and examples of mistakes. Aggregate scores can hide poor behavior for a less common category or a particular operating condition.'
        ],
        example: 'For a spam filter, high recall catches more unwanted messages but may also hide important mail if precision is low.'
      },
      {
        title: 'Overfitting and generalization',
        paragraphs: [
          'Overfitting happens when a model learns details of training examples that do not carry over to new cases. A model that is too complex, trained too long, or exposed to too little data can memorize noise.',
          'Use held-out evaluation, regularization, simpler models, and better examples to improve generalization. The right choice depends on the data and the cost of errors.'
        ],
        example: 'A memorized list of book titles may fail on a new edition, while a model that learns meaningful description patterns can generalize better.'
      },
      {
        title: 'Deploy, monitor, and review',
        paragraphs: [
          'A model’s environment can change after deployment. Monitor input quality, error rates, latency, and user feedback, and define a rollback plan before the system is relied upon.',
          'People affected by a prediction need an appropriate way to understand and challenge it. Reassess whether the model still serves its purpose and retire it when its risks exceed its value.'
        ],
        example: 'A library can monitor recommendation diversity and let readers hide suggestions that are irrelevant or uncomfortable.'
      }
    ]
  }
];

export function getThreeDBookByRouteId(routeId) {
  if (!routeId) return null;
  const bookId = routeId.startsWith('sample-')
    ? routeId.slice('sample-'.length)
    : routeId;
  return threeDBooks.find((book) => book.id === bookId) || null;
}
