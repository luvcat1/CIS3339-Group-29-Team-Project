# Data Platform Frontend

This project uses [VueJS 3](https://vuejs.org/) with [Vite](https://vitejs.dev/) and [TailwindCSS](https://tailwindcss.com/).
For form validation [Vuelidate](https://vuelidate-next.netlify.app/) is used.

State management is done via [Pinia](https://pinia.vuejs.org/).

For end-to-end local and hosted deployment instructions, see
[../README.md](../README.md).

## Project setup

    npm install

### Before startup
You need to either have a local backend running and or use a cloud deployed backend.

Copy `.env.example` to `.env` and set the API base URL:

    VITE_ROOT_API=http://localhost:3000

VITE_ROOT_API is the URL for the backend API, either on localhost or in the cloud.
### Compiles and hot-reloads for development

    npm run dev
