import NextAuth from "next-auth"
import GitHub from "next-auth/providers/github"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "./lib/prisma"

type UserWithGitHubId = { githubId?: string | null }

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
      profile(profile) {
        return {
          id: profile.id.toString(),
          name: profile.name || profile.login,
          email: profile.email || `${profile.id}@users.noreply.github.com`,
          image: profile.avatar_url,
          githubId: profile.id.toString(),
        }
      },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      // Attach user id and github info to session
      if (session.user) {
        session.user.id = user.id
        session.user.githubId = (user as UserWithGitHubId).githubId
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
})
