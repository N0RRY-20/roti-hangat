import { createFileRoute } from '@tanstack/react-router'
import { BakeryStorefront2D } from '../components/bakery/BakeryStorefront2D'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return <BakeryStorefront2D />
}
