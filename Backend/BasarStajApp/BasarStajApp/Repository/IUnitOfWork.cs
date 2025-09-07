using BasarStajApp.Models.Entity;

namespace BasarStajApp.Repositories.Interfaces
{
    public interface IUnitOfWork : IDisposable
    {
        IGenericRepository<MyGeometry> Points { get; }
        Task<int> CompleteAsync();
    }
}
