import { z } from 'zod';

// Base schema for common fields like 'id'
const BaseToolCallSchema = z.object({
  id: z
    .string()
    .optional()
    .describe('An optional identifier for the tool call.'),
});

// Specific tool schemas with strict arguments
const ReadClassToolCallArgsSchema = z.object({
  class_name: z.string().describe('The name of the class to read.'),
});
const ReadClassToolCallSchema = BaseToolCallSchema.extend({
  name: z
    .literal('read_class')
    .describe('Tool to read a class implementation.'),
  args: ReadClassToolCallArgsSchema,
});

const ReadMethodToolCallArgsSchema = z.object({
  class_name: z
    .string()
    .optional()
    .describe('Optional: The name of the class containing the method.'),
  method_name: z.string().describe('The name of the method to read.'),
});
const ReadMethodToolCallSchema = BaseToolCallSchema.extend({
  name: z
    .literal('read_method')
    .describe('Tool to read a method implementation within a class.'),
  args: ReadMethodToolCallArgsSchema,
});

const ReadFunctionToolCallArgsSchema = z.object({
  function_name: z
    .string()
    .describe('The name of the standalone function to read.'),
});
const ReadFunctionToolCallSchema = BaseToolCallSchema.extend({
  name: z
    .literal('read_function')
    .describe('Tool to read a standalone function implementation.'),
  args: ReadFunctionToolCallArgsSchema,
});

const ReadFileToolCallArgsSchema = z.object({
  file_path: z.string().describe('The relative path to the file to read.'),
});
const ReadFileToolCallSchema = BaseToolCallSchema.extend({
  name: z
    .literal('read_file')
    .describe('Tool to read the entire content of a file.'),
  args: ReadFileToolCallArgsSchema,
});

// Discriminated union for the final ToolCallSchema
export const ToolCallSchema = z
  .discriminatedUnion(
    'name',
    [
      ReadClassToolCallSchema,
      ReadMethodToolCallSchema,
      ReadFunctionToolCallSchema,
      ReadFileToolCallSchema,
    ],
    {
      errorMap: (issue, ctx) => {
        if (issue.code === 'invalid_union_discriminator') {
          return {
            message: `Invalid tool name. Expected one of: 'read_class', 'read_method', 'read_function', 'read_file'. Received: ${JSON.stringify(ctx.data.name)}`,
          };
        }
        return { message: ctx.defaultError };
      },
    },
  )
  .describe(
    'Schema defining a specific tool call with its required arguments.',
  );
