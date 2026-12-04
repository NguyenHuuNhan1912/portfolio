import { type RouteConfig, index, route } from "@react-router/dev/routes"

export default [
  index("routes/main/home.tsx"),
  route("demo", "routes/main/demo/index.tsx"),
] satisfies RouteConfig
