import express from "express";
import dotenv from "dotenv"
import { GoogleGenAI, type FunctionDeclaration } from '@google/genai';
dotenv.config();

const app = express();
const PORT = 3001;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
})

function calculateSum(a: number, b: number) {
    console.log('Gemini calculating sum of', a, 2);
    return `Sum is ${a + b}`;
}

function multiplyBy2(num: number) {
    console.log('Gemini calculating multiplyBy2 for', num);
    return `Result is ${2 * num}`
}

function raiseTo2(num: number) {
    console.log('Gemini calculating raiseTo2 for', num);
    return `Result is ${num * num}`
}

const sumFunctionCall: FunctionDeclaration = {
    name: 'sum',
    description: 'This tool is used to find the sum of 2 numbers',
    parametersJsonSchema: {
        type: 'object',
        properties: {
            a: {
                type: 'number',
            },
            b: {
                type: 'number',
            },
        },
        required: ['a', 'b'],
    },
};

const multiplyFunctionCall: FunctionDeclaration = {
    name: 'multiply',
    description: 'This tool is used to multiply the number by 2',
    parametersJsonSchema: {
        type: 'object',
        properties: {
            a: {
                type: 'number'
            }
        },
        required: ['a']
    }
};

const raiseTo2FunctionCall: FunctionDeclaration = {
    name: 'raise',
    description: 'This tool is used to raise to power 2',
    parametersJsonSchema: {
        type: 'object',
        properties: {
            a: {
                type: 'number'
            }
        },
        required: ['a']
    }
}

const start = async (prompt: string) => {

    let messages: any[] = [
        { role: "user", parts: [{ text: prompt }] },
    ];

    while (true) {
        const response = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: messages,
            config: {
                tools: [{ functionDeclarations: [sumFunctionCall, multiplyFunctionCall, raiseTo2FunctionCall] }]
            }
        });

        if (!response) {
            console.log('No response, exiting the process!!');
            process.exit()
        }

        const candidate = (response as any).candidates?.[0];
        const parts = candidate?.content?.parts ?? [];
        const functionCalls = parts.filter((p: any) => p.functionCall);

        console.log('candidate -->', JSON.stringify(candidate));
        console.log('parts --> ', JSON.stringify(parts));
        console.log('functional calls -->', JSON.stringify(functionCalls));

        if (functionCalls && functionCalls.length > 0) {
            for (const callPart of functionCalls) {
                const call = callPart.functionCall;
                let result;

                switch (call.name) {
                    case "sum":
                        result = calculateSum(call.args.a, call.args.b);
                        break;
                    case "multiply":
                        result = multiplyBy2(call.args.a);
                        break;
                    case "raise":
                        result = raiseTo2(call.args.a);
                        break;
                    default:
                        result = "Unknown function";
                }

                messages.push({
                    role: "model",
                    parts: [callPart],
                });
                messages.push({
                    role: "user",
                    parts: [
                        {
                            functionResponse: {
                                name: call.name,
                                response: { result },
                            },
                        },
                    ],
                });
            }
        } else {
            const finalText = parts.map((p: any) => p.text || "").join(" ");
            console.log("✅ Final Answer:", finalText);
            break;
        }

    }
}

app.listen(PORT, () => {
    console.log(`Server is listening on port: ${PORT}`)
    start('First calculate the sum of 2 and 3, then multiply the result by 2, then raise the power of 2');
})