import { ident, mc, tf, type SubjectSeed } from "./question_builders.js";

const INSTRUCTIONS = "Read each question carefully. Choose the best answer or type your answer where needed.";

export const subjects: SubjectSeed[] = [
  {
    name: "Mathematics",
    description: "Numbers, equations, shapes, and problem solving.",
    owner: "maria",
    categories: [
      {
        name: "Algebra",
        description: "Working with variables and equations.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "Linear Equations",
                description: "Solving equations with one variable.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Solving One Step Equations",
                        description: "Quick check on one step equations.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 10,
                        status: "published",
                        questions: [
                          mc("Solve for x: x + 7 = 15", ["6", "7", "8", "9"], 2),
                          mc("Solve for x: 3x = 21", ["6", "7", "8", "9"], 1),
                          mc("Solve for y: y - 4 = 9", ["5", "12", "13", "14"], 2),
                          tf("The solution of x / 2 = 6 is x = 3.", false, "Multiply both sides by 2 to get x = 12."),
                          ident("Solve for n: n + 12 = 30. Write the number only.", ["18"]),
                        ],
                      },
                      {
                        name: "Two Step Equations Check",
                        description: "Practice with two step equations.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 15,
                        passing_percent: 70,
                        max_attempts: 3,
                        shuffle_questions: true,
                        status: "published",
                        questions: [
                          mc("Solve: 2x + 3 = 11", ["3", "4", "5", "6"], 1),
                          mc("Solve: 5x - 10 = 20", ["4", "5", "6", "7"], 2),
                          ident("Solve: (x / 3) + 2 = 6. Write the value of x.", ["12"]),
                          tf("To solve 4x + 1 = 9, you first divide both sides by 4.", false, "First subtract 1 from both sides, then divide by 4."),
                        ],
                      },
                    ],
                  },
                  {
                    name: "Long Exams",
                    quizzes: [
                      {
                        name: "Linear Equations Long Exam",
                        description: "Full exam on linear equations.",
                        instructions: "Show your best work. Each question has its own points.",
                        duration_minutes: 30,
                        passing_percent: 75,
                        max_attempts: 1,
                        show_answers: false,
                        status: "draft",
                        questions: [
                          mc("Solve: 7x - 5 = 2x + 20", ["3", "4", "5", "6"], 2, 2),
                          mc("Which equation has x = 2 as its solution?", ["x + 3 = 6", "2x - 1 = 3", "x / 2 = 3", "3x = 9"], 1, 2),
                          ident("Solve: 9 - 2x = 1. Write the value of x.", ["4"], null, 2),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            name: "Week 2",
            topics: [
              {
                name: "Systems of Equations",
                description: "Solving two equations together.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Substitution Method Quiz",
                        description: "Solve systems by substitution.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 15,
                        status: "published",
                        questions: [
                          mc("If y = 2x and x + y = 12, what is x?", ["2", "3", "4", "6"], 2),
                          mc("In the same system, what is y?", ["4", "6", "8", "10"], 2),
                          tf("Substitution means replacing one variable with an equal expression.", true),
                          ident("Solve: x + y = 10 and y = 3. What is x?", ["7"]),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        name: "Geometry",
        description: "Angles, lines, and shapes.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "Angles",
                description: "Measuring and naming angles.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Types of Angles Quiz",
                        description: "Name angles by their size.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 10,
                        status: "published",
                        questions: [
                          mc("An angle that measures 90 degrees is called", ["Acute", "Right", "Obtuse", "Straight"], 1),
                          mc("An angle that measures 120 degrees is", ["Acute", "Right", "Obtuse", "Straight"], 2),
                          tf("A straight angle measures 180 degrees.", true),
                          tf("Two angles that add up to 90 degrees are supplementary.", false, "They are complementary. Supplementary angles add up to 180 degrees."),
                          ident("What do you call an angle that measures less than 90 degrees?", ["acute", "acute angle"]),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            name: "Week 2",
            topics: [
              {
                name: "Triangles",
                description: "Properties of triangles.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Triangle Angle Sum Quiz",
                        description: "Find missing angles in triangles.",
                        instructions: INSTRUCTIONS,
                        status: "published",
                        questions: [
                          mc("The angles of a triangle add up to", ["90 degrees", "180 degrees", "270 degrees", "360 degrees"], 1),
                          ident("Two angles of a triangle are 50 and 60 degrees. What is the third angle?", ["70", "70 degrees"]),
                          tf("A triangle can have two right angles.", false, "Two right angles already add up to 180 degrees, so no angle is left."),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "General Science",
    description: "Living things, matter, and how nature works.",
    owner: "daniel",
    categories: [
      {
        name: "Biology",
        description: "The study of living things.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "Cell Structure",
                description: "Parts of plant and animal cells.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Parts of the Cell Quiz",
                        description: "Match cell parts to their jobs.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 10,
                        status: "published",
                        questions: [
                          mc("Which part of the cell controls its activities?", ["Nucleus", "Cell Wall", "Vacuole", "Ribosome"], 0),
                          mc("Which organelle produces most of the cell's energy?", ["Golgi Body", "Mitochondria", "Nucleus", "Lysosome"], 1),
                          tf("Plant cells have a cell wall, but animal cells do not.", true),
                          ident("What is the jelly-like substance inside a cell called?", ["cytoplasm"]),
                          mc("Which structure controls what enters and leaves the cell?", ["Cell Membrane", "Chloroplast", "Nucleus", "Cytoplasm"], 0),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            name: "Week 2",
            topics: [
              {
                name: "Photosynthesis",
                description: "How plants make food.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Photosynthesis Basics",
                        description: "Inputs and outputs of photosynthesis.",
                        instructions: INSTRUCTIONS,
                        max_attempts: 2,
                        status: "published",
                        questions: [
                          mc("Which gas do plants take in for photosynthesis?", ["Oxygen", "Carbon Dioxide", "Nitrogen", "Hydrogen"], 1),
                          ident("What green pigment captures sunlight in plants?", ["chlorophyll"]),
                          tf("Photosynthesis releases oxygen.", true),
                          mc("Where does photosynthesis mainly happen?", ["Mitochondria", "Chloroplast", "Nucleus", "Ribosome"], 1),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        name: "Chemistry",
        description: "Matter and how it changes.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "States of Matter",
                description: "Solids, liquids, and gases.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "States of Matter Quiz",
                        description: "Describe solids, liquids, and gases.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 10,
                        status: "published",
                        questions: [
                          mc("Which state of matter has a fixed shape and fixed volume?", ["Solid", "Liquid", "Gas", "Plasma"], 0),
                          ident("What is the change from liquid to gas called?", ["evaporation", "boiling", "vaporization"]),
                          tf("Gas particles are packed tightly together.", false, "Gas particles are far apart and move freely."),
                          mc("At what temperature in degrees Celsius does water freeze at sea level?", ["-10", "0", "10", "100"], 1),
                        ],
                      },
                    ],
                  },
                  {
                    name: "Midterm Exams",
                    quizzes: [
                      {
                        name: "Chemistry Midterm Exam",
                        description: "Midterm exam for chemistry.",
                        instructions: "You have one attempt. Answers are shown after the exam period ends.",
                        duration_minutes: 30,
                        passing_percent: 75,
                        max_attempts: 1,
                        show_answers: false,
                        status: "published",
                        open_in_days: -1,
                        close_in_days: 30,
                        questions: [
                          mc("What is the chemical symbol for water?", ["H2O", "HO2", "O2H", "H2O2"], 0, 2),
                          mc("Which of these is a physical change?", ["Burning wood", "Rusting iron", "Melting ice", "Baking a cake"], 2, 2),
                          ident("What is the chemical symbol for sodium?", ["na"], null, 2),
                          tf("A mixture can be separated by physical means.", true, null, 2),
                          mc("Which particle has a negative charge?", ["Proton", "Neutron", "Electron", "Nucleus"], 2, 2),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "English",
    description: "Grammar, reading, and writing skills.",
    owner: "maria",
    categories: [
      {
        name: "Grammar",
        description: "Rules for clear sentences.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "Parts of Speech",
                description: "Nouns, verbs, and more.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Nouns and Verbs Quiz",
                        description: "Find nouns and verbs in sentences.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 10,
                        status: "published",
                        questions: [
                          mc("Which word is a noun? \"The dog barked loudly.\"", ["The", "dog", "barked", "loudly"], 1),
                          mc("Which word is a verb? \"She sings every morning.\"", ["She", "sings", "every", "morning"], 1),
                          ident("What do you call a word that describes a noun?", ["adjective"]),
                          tf("A pronoun takes the place of a noun.", true),
                          tf("The word \"quickly\" is an adjective.", false, "Quickly is an adverb because it describes how an action is done."),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        name: "Literature",
        description: "Stories, poems, and their meaning.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "Short Stories",
                description: "Elements of a short story.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Story Elements Quiz",
                        description: "Setting, character, and conflict.",
                        instructions: INSTRUCTIONS,
                        status: "published",
                        questions: [
                          mc("What is the setting of a story?", ["The time and place", "The main problem", "The lesson", "The author"], 0),
                          ident("What do you call the person or animal a story is about?", ["character", "main character"]),
                          tf("The climax is the most exciting part of the story.", true),
                          mc("The problem that the characters face is called the", ["Conflict", "Setting", "Theme", "Title"], 0),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Computer Science",
    description: "Programming, data, and how computers connect.",
    owner: "daniel",
    categories: [
      {
        name: "Programming Basics",
        description: "First steps in writing code.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "Variables",
                description: "Storing and naming values.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "Variables and Data Types",
                        description: "Know your data types.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 10,
                        status: "published",
                        questions: [
                          mc("Which data type stores whole numbers?", ["String", "Integer", "Boolean", "Float"], 1),
                          mc("Which value is a boolean?", ["true", "\"Hello\"", "42", "3.14"], 0),
                          tf("A variable is a named place that stores a value.", true),
                          ident("What keyword declares a constant in JavaScript?", ["const"]),
                          mc("Which of these is a valid variable name in most languages?", ["total_score", "2total", "total score", "total-score"], 0),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            name: "Week 2",
            topics: [
              {
                name: "Loops",
                description: "Repeating actions in code.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "For and While Loops",
                        description: "Opens soon. Practice with loops.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 12,
                        status: "published",
                        open_in_days: 3,
                        close_in_days: 21,
                        questions: [
                          mc("Which loop repeats while a condition is true?", ["While loop", "If statement", "Function", "Array"], 0),
                          tf("A for loop is often used when the number of repeats is known.", true),
                          ident("What do you call a loop that never stops?", ["infinite loop"]),
                          mc("How many times does \"for i in range(3)\" run in Python?", ["2", "3", "4", "0"], 1),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        name: "Networking",
        description: "How devices talk to each other.",
        weeks: [
          {
            name: "Week 1",
            topics: [
              {
                name: "Internet Basics",
                description: "Addresses, routers, and protocols.",
                types: [
                  {
                    name: "Quizzes",
                    quizzes: [
                      {
                        name: "How the Internet Works",
                        description: "Core ideas behind the internet.",
                        instructions: INSTRUCTIONS,
                        duration_minutes: 10,
                        status: "published",
                        questions: [
                          mc("What does IP stand for?", ["Internet Protocol", "Internal Program", "Interface Port", "Internet Process"], 0),
                          ident("What device directs data between networks?", ["router"]),
                          tf("A URL is the address of a web page.", true),
                          mc("Which protocol is used to load secure web pages?", ["HTTPS", "FTP", "SMTP", "DHCP"], 0),
                        ],
                      },
                    ],
                  },
                  {
                    name: "Long Exams",
                    quizzes: [
                      {
                        name: "Internet Basics Long Exam",
                        description: "Draft exam with no questions yet.",
                        instructions: "Questions will be added soon.",
                        status: "draft",
                        questions: [],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
