import { loadStripe } from '@stripe/stripe-js'
import { STRIPE_PK } from '../config'

export const stripePromise = STRIPE_PK ? loadStripe(STRIPE_PK) : null
