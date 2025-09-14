import express from "express";
import dotenv from "dotenv"
import { GoogleGenAI, type FunctionDeclaration } from '@google/genai';
dotenv.config();

const app = express();
const PORT = 3001;

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
})

const start = async () => {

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

    function calculateSum(a: number, b: number) {
        return `Sum is ${a + b}`;
    }


    const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: 'Whats the sum of 2 and 3',
        config: {
            tools: [{ functionDeclarations: [sumFunctionCall] }]
        }
    });

    if (!response) {
        process.exit()
    }

    const functionCalls = (response as any).functionCalls;

    if (functionCalls && functionCalls.length > 0) {
        console.log(`Processing ${functionCalls.length} function calls:`);

        const functionResponses = [];

        for (const call of functionCalls) {
            console.log(`Executing: ${call.name} with args:`, call.args);

            let functionResult;
            switch (call.name) {
                case 'sum':
                    functionResult = calculateSum(call?.args?.a, call?.args?.b);
                    break;
                default:
                    functionResult = 'Unknown function';
            }

            functionResponses.push({
                functionResponse: {
                    name: call.name,
                    response: { result: functionResult }
                }
            });
        }

        let candidateContent = (response as any).candidates?.[0]?.content;
        if (!candidateContent) {
            candidateContent = { role: "model", parts: [{ text: "" }] };
        }

        const finalResult = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: [
                {
                    role: "user",
                    parts: [{ text: 'Whats the sum of 2 and 3' }]
                },
                candidateContent,
                { role: 'user', parts: functionResponses }
            ],
        });
        console.log(finalResult.text)
    } else {
        console.log('Direct response:', response.text);
    }

}

app.listen(PORT, () => {
    console.log(`Server is listening on port: ${PORT}`)
    start();
})