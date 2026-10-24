import { createConfigForNuxt } from "@nuxt/eslint-config/flat";

const sharedControlAppearance = {
  meta: { type: 'problem', schema: [], messages: { appearance: 'Keep control appearance in ui/form-control.ts and field spacing in FormField (gap-2). Set layout and width on the field container.' } },
  create(context) {
    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      VAttribute(node) {
        const name = node.parent.parent.rawName;
        if (!['Input', 'Textarea', 'SelectTrigger', 'DatePicker', 'FormField'].includes(name)) return;
        const isStyle = node.directive ? node.key.name.name === 'bind' && node.key.argument?.name === 'style' : node.key.name === 'style';
        if (isStyle) { context.report({ node, messageId: 'appearance' }); return; }
        const isClass = node.directive ? node.key.name.name === 'bind' && node.key.argument?.name === 'class' : node.key.name === 'class';
        if (!isClass) return;
        const forbidden = name === 'FormField' ? /^(gap-|space-[xy]-)/ : /^(h-|min-h-|max-h-|p[trblxy]?-|m[trblxy]?-|gap-|space-[xy]-|border($|-)|rounded($|-)|bg-|text-|shadow($|-)|ring-|outline-|font-|leading-)/;
        if (node.directive || node.value?.value.split(/\s+/).some(token => forbidden.test(token.slice(token.lastIndexOf(':') + 1)))) context.report({ node, messageId: 'appearance' });
      },
    });
  },
};

export default createConfigForNuxt({
  features: {
    tooling: true,
    stylistic: false,
  },
})
  .append({ ignores: ['.nuxt-e2e/**'] })
  .append({
    files: ['app/**/*.vue'],
    ignores: ['app/components/ui/**'],
    plugins: { 'project-ui': { rules: { 'shared-control-appearance': sharedControlAppearance } } },
    rules: {
      'project-ui/shared-control-appearance': 'error',
      'vue/no-restricted-html-elements': ['error',
        { element: 'input', message: 'Use the shared Input or Checkbox components inside FormField / CheckboxField.' },
        { element: 'textarea', message: 'Use the shared Textarea component inside FormField.' },
        { element: 'select', message: 'Use the shared Select components.' },
        { element: 'label', message: 'Use FormField / CheckboxField, or Label for visually hidden labels.' },
      ],
    },
  })
  .override("nuxt/vue/rules", {
    rules: {
      "vue/multi-word-component-names": "off",
      "vue/no-v-html": "off",
    },
  })
  .override("nuxt/typescript/rules", {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  });
