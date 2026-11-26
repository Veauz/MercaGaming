import GameCard from './GameCard'

export default function GameList({ games, ...actions }) {
  return (
    <div className="row">
      {games.map((game) => <GameCard key={game.id} game={game} {...actions} />)}
    </div>
  )
}
